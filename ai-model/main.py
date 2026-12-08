
import os
import io
import json
import asyncio
import logging
import hashlib
import urllib.request
import urllib.parse
import urllib.error
import socket
from datetime import datetime, timezone

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    Form,
    HTTPException,
    Query,
)
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

# --------------------------------------------------
# LOGGING
# --------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)

logger = logging.getLogger("agrimitra")


# --------------------------------------------------
# APPLICATION CONFIGURATION
# --------------------------------------------------

APP_VERSION = "5.0.0"

app = FastAPI(
    title="AgriMitra AI Backend",
    description="CropDoctor AI and Hybrid Mandi Market Price API",
    version=APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "https://agrimitra-itfdsmjfu-karthik-3cc2.vercel.app",
        "https://agrimitratwo.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
]

MAX_IMAGE_SIZE = 5 * 1024 * 1024

GEMINI_MODEL = "gemini-3.6-flash"

MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"

MANDI_API_URL = (
    f"https://api.data.gov.in/resource/{MANDI_RESOURCE_ID}"
)

MANDI_CACHE_TABLE = "mandi_price_cache"


# --------------------------------------------------
# HOME AND HEALTH
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "AgriMitra AI backend is running!",
        "version": APP_VERSION,
        "supported_crops": "Multiple crop types - automatic identification",
        "features": [
            "Crop identification",
            "Possible disease identification",
            "Visual symptom analysis",
            "Farming recommendations",
            "Live mandi market prices",
            "Supabase mandi price cache",
            "Cached state-wise mandi districts",
        ],
        "ai_status": "Gemini API configured",
        "mandi_status": "Hybrid live API and Supabase cache",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "version": APP_VERSION,
    }
# --------------------------------------------------
# TEMPORARY MANDI NETWORK DIAGNOSTIC
# --------------------------------------------------

@app.get("/diagnostics/mandi-connectivity")
def diagnose_mandi_connectivity():

    hostname = "api.data.gov.in"

    result = {
        "diagnostic": "AgriMitra Mandi Connectivity",
        "hostname": hostname,
        "dns": "not_tested",
        "https": "not_tested",
        "connection": "not_tested",
    }

    # Test DNS resolution
    try:
        socket.getaddrinfo(
            hostname,
            443,
            type=socket.SOCK_STREAM,
        )

        result["dns"] = "success"

    except socket.gaierror as error:

        result["dns"] = "failed"
        result["error"] = str(error)

        return result

    # Test HTTPS without an API key.
    # HTTP 401 or 403 still means the connection succeeded.
    test_url = (
        f"{MANDI_API_URL}"
        "?format=json&limit=1"
    )

    request = urllib.request.Request(
        test_url,
        headers={
            "Accept": "application/json",
            "User-Agent": "AgriMitra-Diagnostic/1.0",
        },
        method="GET",
    )

    try:

        with urllib.request.urlopen(
            request,
            timeout=20,
        ) as response:

            result["https"] = "success"
            result["connection"] = "success"
            result["http_status"] = response.status

    except urllib.error.HTTPError as error:

        result["https"] = "success"
        result["connection"] = "success"
        result["http_status"] = error.code

        result["message"] = (
            "Server reached data.gov.in. "
            "Authentication may be required."
        )

    except urllib.error.URLError as error:

        result["https"] = "failed"
        result["connection"] = "failed"
        result["error"] = str(error.reason)

    except Exception as error:

        result["https"] = "failed"
        result["connection"] = "failed"
        result["error"] = str(error)

    return result

# --------------------------------------------------
# ENVIRONMENT HELPERS
# --------------------------------------------------

def get_mandi_api_key():
    api_key = os.getenv("DATA_GOV_IN_API_KEY")

    if not api_key:
        raise RuntimeError(
            "DATA_GOV_IN_API_KEY is not configured."
        )

    return api_key.strip()


def get_supabase_config():
    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    service_key = os.getenv(
        "SUPABASE_SERVICE_ROLE_KEY", ""
    ).strip()

    if not supabase_url or not service_key:
        raise RuntimeError(
            "Supabase cache environment variables are missing."
        )

    return supabase_url.rstrip("/"), service_key


# --------------------------------------------------
# GENERIC HTTP HELPER
# --------------------------------------------------

def http_json_request(
    url,
    method="GET",
    headers=None,
    body=None,
    timeout=30,
):
    request_headers = {
        "Accept": "application/json",
        "User-Agent": "AgriMitra/5.0",
    }

    if headers:
        request_headers.update(headers)

    body_bytes = None

    if body is not None:
        body_bytes = json.dumps(body).encode("utf-8")
        request_headers["Content-Type"] = "application/json"

    request = urllib.request.Request(
        url,
        data=body_bytes,
        headers=request_headers,
        method=method,
    )

    with urllib.request.urlopen(
        request,
        timeout=timeout,
    ) as response:
        response_text = response.read().decode(
            "utf-8",
            errors="replace",
        )

        if not response_text:
            return response.status, None

        return response.status, json.loads(response_text)


# --------------------------------------------------
# OFFICIAL MANDI PROVIDER
# --------------------------------------------------

def fetch_mandi_data(params):
    query_string = urllib.parse.urlencode(params)
    url = f"{MANDI_API_URL}?{query_string}"

    try:
        logger.info(
            "Requesting official Mandi provider."
        )

        status, data = http_json_request(
            url,
            timeout=30,
        )

        logger.info(
            "Mandi provider responded with HTTP %s.",
            status,
        )

        if not isinstance(data, dict):
            raise ValueError(
                "Mandi provider returned an invalid response."
            )

        if data.get("status") == "error":
            raise RuntimeError(
                "Mandi provider rejected the request: "
                + str(data.get("message", "Unknown provider error"))
            )

        return status, data

    except urllib.error.HTTPError as error:
        error_text = error.read().decode(
            "utf-8",
            errors="replace",
        )

        logger.error(
            "MANDI PROVIDER HTTP ERROR: status=%s response=%s",
            error.code,
            error_text[:1000],
        )
        raise

    except urllib.error.URLError as error:
        logger.error(
            "MANDI PROVIDER CONNECTION ERROR: %r",
            error.reason,
        )
        raise

    except Exception:
        logger.exception(
            "MANDI PROVIDER REQUEST FAILED"
        )
        raise


# --------------------------------------------------
# SUPABASE REST API
# --------------------------------------------------


def supabase_request(
    method,
    query_params=None,
    body=None,
    extra_headers=None,
):
    supabase_url, service_key = get_supabase_config()

    url = (
        f"{supabase_url}/rest/v1/{MANDI_CACHE_TABLE}"
    )

    if query_params:
        url += "?" + urllib.parse.urlencode(
            query_params,
            doseq=True,
        )

    # New sb_secret_ keys are sent through apikey.
    # Do not send them as JWT Bearer tokens.
    headers = {
        "apikey": service_key,
        "Accept": "application/json",
    }

    if extra_headers:
        headers.update(extra_headers)

    try:
        return http_json_request(
            url,
            method=method,
            headers=headers,
            body=body,
            timeout=30,
        )

    except urllib.error.HTTPError as error:
        error_text = error.read().decode(
            "utf-8",
            errors="replace",
        )

        logger.error(
            "SUPABASE CACHE HTTP ERROR: status=%s response=%s",
            error.code,
            error_text[:1500],
        )

        raise

    except Exception:
        logger.exception(
            "SUPABASE CACHE REQUEST FAILED"
        )
        raise


# --------------------------------------------------
# MANDI RECORD NORMALIZATION
# --------------------------------------------------

def safe_number(value):
    if value is None or value == "":
        return None

    try:
        cleaned = str(value).replace(",", "").strip()
        return float(cleaned)
    except (ValueError, TypeError):
        return None


def normalize_mandi_record(record, provider_updated_date=None):
    raw = dict(record)

    normalized = {
        "state": str(raw.get("state") or "").strip(),
        "district": str(raw.get("district") or "").strip(),
        "market": str(raw.get("market") or "").strip(),
        "commodity": str(raw.get("commodity") or "").strip(),
        "variety": str(raw.get("variety") or "").strip(),
        "grade": str(raw.get("grade") or "").strip(),
        "arrival_date": str(raw.get("arrival_date") or "").strip(),
        "min_price": safe_number(raw.get("min_price")),
        "max_price": safe_number(raw.get("max_price")),
        "modal_price": safe_number(raw.get("modal_price")),
        "provider_updated_date": (
            str(provider_updated_date)
            if provider_updated_date is not None
            else None
        ),
        "raw_record": raw,
    }

    key_data = {
        key: normalized[key]
        for key in [
            "state",
            "district",
            "market",
            "commodity",
            "variety",
            "grade",
            "arrival_date",
            "min_price",
            "max_price",
            "modal_price",
        ]
    }

    key_text = json.dumps(
        key_data,
        sort_keys=True,
        ensure_ascii=False,
    )

    normalized["record_key"] = hashlib.sha256(
        key_text.encode("utf-8")
    ).hexdigest()

    return normalized


# --------------------------------------------------
# SAVE LIVE RECORDS TO SUPABASE
# --------------------------------------------------

def save_mandi_records(records, provider_updated_date=None):
    if not records:
        return 0

    normalized_records = [
        normalize_mandi_record(
            record,
            provider_updated_date,
        )
        for record in records
        if isinstance(record, dict)
    ]

    if not normalized_records:
        return 0

    try:
        saved = 0

        # Small batches prevent oversized requests.
        for start in range(0, len(normalized_records), 200):
            batch = normalized_records[start:start + 200]

            supabase_request(
                "POST",
                query_params={
                    "on_conflict": "record_key",
                },
                body=batch,
                extra_headers={
                    "Prefer": "resolution=merge-duplicates,return=minimal",
                },
            )

            saved += len(batch)

        logger.info(
            "Saved %s Mandi records to Supabase cache.",
            saved,
        )

        return saved

    except Exception:
        logger.exception(
            "MANDI CACHE SAVE FAILED. Live results will still be returned."
        )
        return 0


# --------------------------------------------------
# CACHE FILTER HELPERS
# --------------------------------------------------

def build_cache_filters(
    state=None,
    district=None,
    market=None,
    commodity=None,
    variety=None,
):
    filters = {
        "select": "raw_record,cached_at,provider_updated_date",
    }

    supplied = {
        "state": state,
        "district": district,
        "market": market,
        "commodity": commodity,
        "variety": variety,
    }

    for field, value in supplied.items():
        if value and value.strip():
            filters[field] = f"eq.{value.strip()}"

    return filters


# --------------------------------------------------
# READ MANDI CACHE
# --------------------------------------------------

def read_mandi_cache(
    state=None,
    district=None,
    market=None,
    commodity=None,
    variety=None,
    limit=50,
    offset=0,
):
    params = build_cache_filters(
        state=state,
        district=district,
        market=market,
        commodity=commodity,
        variety=variety,
    )

    params["order"] = "cached_at.desc"
    params["limit"] = str(limit)
    params["offset"] = str(offset)

    try:
        _, rows = supabase_request(
            "GET",
            query_params=params,
        )

        if not isinstance(rows, list):
            return []

        return rows

    except Exception:
        logger.exception(
            "MANDI CACHE READ FAILED."
        )
        return []


def records_from_cache(rows):
    records = []

    for row in rows:
        raw = row.get("raw_record")

        if isinstance(raw, dict):
            records.append(raw)

    return records


def latest_cache_time(rows):
    values = [
        row.get("cached_at")
        for row in rows
        if row.get("cached_at")
    ]

    return max(values) if values else None


# --------------------------------------------------
# MANDI RESPONSE BUILDER
# --------------------------------------------------

def mandi_response(
    records,
    total,
    count,
    limit,
    offset,
    data_source,
    updated_date=None,
    cached_at=None,
    message=None,
):
    result = {
        "title": (
            "Current Daily Price of Various Commodities "
            "from Various Markets (Mandi)"
        ),
        "records": records,
        "total": total,
        "count": count,
        "limit": limit,
        "offset": offset,
        "updated_date": updated_date,
        "data_source": data_source,
        "cached_at": cached_at,
    }

    if message:
        result["message"] = message

    return result


# --------------------------------------------------
# MANDI MARKET PRICES - HYBRID
# --------------------------------------------------

@app.get("/mandi")
async def get_mandi_prices(
    state: str = Query(default=None),
    district: str = Query(default=None),
    market: str = Query(default=None),
    commodity: str = Query(default=None),
    variety: str = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    supplied = {
        "state": state,
        "district": district,
        "market": market,
        "commodity": commodity,
        "variety": variety,
    }

    # First attempt: official live provider.
    try:
        api_key = get_mandi_api_key()

        params = {
            "api-key": api_key,
            "format": "json",
            "limit": str(limit),
            "offset": str(offset),
        }

        provider_filters = {
            "state": "filters[state.keyword]",
            "district": "filters[district]",
            "market": "filters[market]",
            "commodity": "filters[commodity]",
            "variety": "filters[variety]",
        }

        for name, api_name in provider_filters.items():
            value = supplied.get(name)

            if value and value.strip():
                params[api_name] = value.strip()

        _, data = await asyncio.to_thread(
            fetch_mandi_data,
            params,
        )

        live_records = data.get("records") or []

        if live_records:
            saved_count = await asyncio.to_thread(
                save_mandi_records,
                live_records,
                data.get("updated_date"),
            )

            logger.info(
                "Returning live Mandi records. Cached=%s",
                saved_count,
            )

            return mandi_response(
                records=live_records,
                total=int(data.get("total") or len(live_records)),
                count=int(data.get("count") or len(live_records)),
                limit=limit,
                offset=offset,
                data_source="live",
                updated_date=data.get("updated_date"),
                cached_at=datetime.now(timezone.utc).isoformat(),
            )

        logger.warning(
            "Live Mandi request returned zero records. Trying cache."
        )

    except Exception:
        logger.exception(
            "LIVE MANDI REQUEST FAILED. Trying Supabase cache."
        )

    # Second attempt: Supabase cache.
    cached_rows = await asyncio.to_thread(
        read_mandi_cache,
        state,
        district,
        market,
        commodity,
        variety,
        limit,
        offset,
    )

    cached_records = records_from_cache(cached_rows)

    if cached_records:
        logger.info(
            "Returning %s cached Mandi records.",
            len(cached_records),
        )

        return mandi_response(
            records=cached_records,
            total=len(cached_records),
            count=len(cached_records),
            limit=limit,
            offset=offset,
            data_source="cache",
            cached_at=latest_cache_time(cached_rows),
            message=(
                "Showing previously saved official Mandi records. "
                "Live provider data is currently unavailable."
            ),
        )

    # No live records and no saved records.
    logger.warning(
        "No live Mandi records and no matching cache records."
    )

    return mandi_response(
        records=[],
        total=0,
        count=0,
        limit=limit,
        offset=offset,
        data_source="unavailable",
        message=(
            "Live Mandi data is unavailable and no matching "
            "official records have been cached yet."
        ),
    )


# --------------------------------------------------
# READ CACHED DISTRICTS
# --------------------------------------------------

def read_cached_districts(state):
    districts = set()
    offset = 0
    batch_size = 1000
    max_records = 20000

    try:
        while offset < max_records:
            params = {
                "select": "district",
                "state": f"eq.{state}",
                "limit": str(batch_size),
                "offset": str(offset),
            }

            _, rows = supabase_request(
                "GET",
                query_params=params,
                extra_headers={
                    "Range": f"{offset}-{offset + batch_size - 1}",
                },
            )

            if not isinstance(rows, list) or not rows:
                break

            for row in rows:
                district = str(
                    row.get("district") or ""
                ).strip()

                if district:
                    districts.add(district)

            offset += len(rows)

            if len(rows) < batch_size:
                break

        return sorted(districts, key=str.casefold)

    except Exception:
        logger.exception(
            "CACHED DISTRICT LOOKUP FAILED."
        )
        return []


# --------------------------------------------------
# MANDI DISTRICTS - HYBRID
# --------------------------------------------------

@app.get("/mandi/districts")
async def get_mandi_districts(
    state: str = Query(..., min_length=1),
):
    state = state.strip()

    if not state:
        raise HTTPException(
            status_code=400,
            detail="Please select a state.",
        )

    districts = set()
    offset = 0
    total = 0
    batch_size = 100
    max_records = 10000
    live_success = False

    # First attempt: fetch live district records.
    try:
        api_key = get_mandi_api_key()

        while offset < max_records:
            params = {
                "api-key": api_key,
                "format": "json",
                "limit": str(batch_size),
                "offset": str(offset),
                "filters[state.keyword]": state,
            }

            _, data = await asyncio.to_thread(
                fetch_mandi_data,
                params,
            )

            records = data.get("records") or []
            total = int(data.get("total") or 0)

            if records:
                live_success = True

                await asyncio.to_thread(
                    save_mandi_records,
                    records,
                    data.get("updated_date"),
                )

            for record in records:
                district = str(
                    record.get("district") or ""
                ).strip()

                if district:
                    districts.add(district)

            if len(records) < batch_size:
                break

            offset += len(records)

            if offset >= total:
                break

        if districts:
            return {
                "state": state,
                "districts": sorted(
                    districts,
                    key=str.casefold,
                ),
                "district_count": len(districts),
                "total_records": total,
                "data_source": "live",
                "cached_at": datetime.now(
                    timezone.utc
                ).isoformat(),
            }

    except Exception:
        logger.exception(
            "LIVE DISTRICT REQUEST FAILED. Trying cache."
        )

    # Second attempt: use cached districts.
    cached_districts = await asyncio.to_thread(
        read_cached_districts,
        state,
    )

    if cached_districts:
        return {
            "state": state,
            "districts": cached_districts,
            "district_count": len(cached_districts),
            "total_records": len(cached_districts),
            "data_source": "cache",
            "message": (
                "Showing districts from previously cached "
                "official Mandi records."
            ),
        }

    return {
        "state": state,
        "districts": [],
        "district_count": 0,
        "total_records": 0,
        "data_source": "unavailable",
        "message": (
            "No live district data is available and no "
            "matching districts have been cached yet."
        ),
    }


# --------------------------------------------------
# IMAGE VALIDATION
# --------------------------------------------------

def validate_image(file_type, image_bytes):
    if file_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Upload a JPG, PNG or WEBP image.",
        )

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image size must not exceed 5 MB.",
        )

    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.verify()

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image.",
        )


# --------------------------------------------------
# CHECK IMAGE
# --------------------------------------------------

@app.post("/check-image")
async def check_image(
    crop_name: str = "Auto Detect",
    file: UploadFile = File(...),
):
    image_bytes = await file.read()

    validate_image(
        file.content_type,
        image_bytes,
    )

    return {
        "crop_name": crop_name,
        "image_received": True,
        "image_size_bytes": len(image_bytes),
        "status": "pending",
        "message": (
            "Image received successfully. "
            "Use /diagnose for AI analysis."
        ),
    }


# --------------------------------------------------
# CROP DOCTOR - GEMINI AI
# --------------------------------------------------

@app.post("/diagnose")
async def diagnose_crop(
    crop_name: str = Form("Auto Detect"),
    file: UploadFile = File(...),
):
    image_bytes = await file.read()

    validate_image(
        file.content_type,
        image_bytes,
    )

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured on the server.",
        )

    selected_crop = (
        crop_name or "Auto Detect"
    ).strip()

    if not selected_crop:
        selected_crop = "Auto Detect"

    if selected_crop.lower() in [
        "auto detect",
        "other",
        "unknown",
    ]:
        crop_instruction = """
The farmer has not specified the crop.

Identify the crop from the uploaded image if possible.
Do not assume the crop is Rice, Chilli, Tomato or Cotton.
Consider different crops, including fruits, vegetables,
cereals, pulses, oilseeds, flowers and other agricultural plants.
"""

    else:
        crop_instruction = f"""
The farmer selected: {selected_crop}.

Check whether the image actually shows this crop.
If it does not match, identify the crop visible in the image
if possible and explain the mismatch in expert_advice.
Never force the selected crop name if the image shows something else.
"""

    prompt = f"""
You are AgriMitra CropDoctor, an agricultural image-assistance
system designed to help farmers in India.

YOUR MAIN TASKS:

1. Identify the crop visible in the image.
2. Examine visible leaves, stems, fruits, flowers and plant parts.
3. Look for visible disease symptoms, pest damage or
   nutrient-related symptoms where there is reasonable evidence.
4. Provide practical, general farming recommendations.

CROP IDENTIFICATION:

{crop_instruction}

Support different crop categories, including:

- Cereals: Rice, Wheat, Maize, Millet and others.
- Vegetables: Tomato, Chilli, Brinjal, Onion, Potato and others.
- Fruits: Mango, Banana, Citrus, Grapes, Papaya and others.
- Pulses: Chickpea, Pigeon Pea, Green Gram and others.
- Oilseeds: Groundnut, Sunflower, Soybean and others.
- Cash crops: Cotton, Sugarcane and others.
- Flowers and other cultivated plants.

This is an illustrative list, not a restriction.
Do not limit identification to these examples.

IMPORTANT SAFETY AND ACCURACY RULES:

1. Identify the crop only when the image provides sufficient evidence.
2. If the image does not show a recognizable plant, use "Unknown".
3. Never invent a disease or claim certainty without evidence.
4. Distinguish visible symptoms from possible causes.
5. If the image is unclear or insufficient, use status "uncertain".
6. Do not claim that a disease is confirmed from an image alone.
7. Do not invent pesticide doses, chemical mixtures or application rates.
8. Prefer practical non-chemical precautions when appropriate.
9. Recommend consulting a local agricultural expert before applying
   pesticides or other chemical treatments.
10. If the image does not show a plant, explain this clearly.

RETURN ONLY VALID JSON.

Use exactly this structure:

{{
  "status": "possible or uncertain",
  "crop_name": "Identified crop name or Unknown",
  "possible_disease": "Possible disease or Unknown",
  "visual_symptoms": [
    "Visible symptom 1",
    "Visible symptom 2"
  ],
  "confidence_level": "low, medium or high",
  "recommendations": [
    "Practical recommendation 1",
    "Practical recommendation 2"
  ],
  "expert_advice": "Additional advice for the farmer",
  "disclaimer": "AI suggestions are preliminary and are not a confirmed diagnosis."
}}

Use status "possible" only when there is reasonable visible
evidence of a possible plant health problem.

Use status "uncertain" when the image is unclear, the crop
cannot be identified, or the evidence is insufficient.

For a healthy-looking plant, clearly state that no obvious
disease symptoms were observed. Do not invent a disease.

The crop_name field must contain the crop identified from
the image, not automatically the farmer's selected option.
"""

    try:
        client = genai.Client(api_key=api_key)

        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type=file.content_type,
        )

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[
                prompt,
                image_part,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )

        if not response.text:
            raise ValueError(
                "Gemini returned an empty response."
            )

        result = json.loads(response.text)

        if not isinstance(result, dict):
            raise ValueError(
                "Invalid AI response format."
            )

        if result.get("status") not in [
            "possible",
            "uncertain",
        ]:
            result["status"] = "uncertain"

        if not isinstance(result.get("crop_name"), str):
            result["crop_name"] = "Unknown"

        if not isinstance(result.get("possible_disease"), str):
            result["possible_disease"] = "Unknown"

        for field in [
            "visual_symptoms",
            "recommendations",
        ]:
            if not isinstance(result.get(field), list):
                result[field] = []

        for field in [
            "expert_advice",
            "disclaimer",
            "confidence_level",
        ]:
            if not isinstance(result.get(field), str):
                result[field] = (
                    "Please consult an agricultural expert."
                )

        return {
            "success": True,
            "ai_model": GEMINI_MODEL,
            "analysis": result,
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception(
            "GEMINI DIAGNOSIS FAILED"
        )

        raise HTTPException(
            status_code=502,
            detail="AI diagnosis failed. Please try again later.",
        )
