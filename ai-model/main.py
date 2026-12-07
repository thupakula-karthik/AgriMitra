
import os
import io
import json
import asyncio
import logging
import urllib.request
import urllib.parse
import urllib.error
import traceback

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

app = FastAPI(
    title="AgriMitra AI Backend",
    description="CropDoctor AI and Mandi Market Price API",
    version="4.1.0",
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


# --------------------------------------------------
# HOME AND HEALTH
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "AgriMitra AI backend is running!",
        "version": "4.1.0",
        "supported_crops": "Multiple crop types - automatic identification",
        "features": [
            "Crop identification",
            "Possible disease identification",
            "Visual symptom analysis",
            "Farming recommendations",
            "Mandi market prices",
            "State-wise mandi districts",
        ],
        "ai_status": "Gemini API available",
        "mandi_status": "Mandi API proxy available",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "version": "4.1.0",
    }


# --------------------------------------------------
# MANDI API CONFIGURATION
# --------------------------------------------------

def get_mandi_api_key():

    api_key = os.getenv("DATA_GOV_IN_API_KEY")

    if not api_key:
        logger.error("DATA_GOV_IN_API_KEY is missing.")

        raise HTTPException(
            status_code=503,
            detail="Mandi API key is not configured on Render.",
        )

    return api_key


# --------------------------------------------------
# MANDI API HELPER
# --------------------------------------------------

def fetch_mandi_data(params):

    query_string = urllib.parse.urlencode(params)

    url = f"{MANDI_API_URL}?{query_string}"

    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "AgriMitra/4.1",
        },
        method="GET",
    )

    try:

        logger.info("Sending request to official mandi data service.")

        with urllib.request.urlopen(
            request,
            timeout=30,
        ) as response:

            response_text = response.read().decode("utf-8")

            data = json.loads(response_text)

            logger.info(
                "Mandi provider responded successfully. HTTP %s",
                response.status,
            )

            return response.status, data

    except urllib.error.HTTPError as error:

        error_text = error.read().decode(
            "utf-8",
            errors="replace",
        )

        logger.error(
            "MANDI PROVIDER HTTP ERROR: status=%s, response=%s",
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

    except TimeoutError:

        logger.exception("MANDI PROVIDER CONNECTION TIMEOUT")

        raise

    except json.JSONDecodeError:

        logger.exception(
            "MANDI PROVIDER RETURNED INVALID JSON"
        )

        raise

    except Exception:

        logger.exception(
            "UNEXPECTED ERROR WHILE FETCHING MANDI DATA"
        )

        raise


# --------------------------------------------------
# MANDI MARKET PRICES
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

    try:

        api_key = get_mandi_api_key()

        params = {
            "api-key": api_key,
            "format": "json",
            "limit": str(limit),
            "offset": str(offset),
        }

        filters = {
            "state": "filters[state.keyword]",
            "district": "filters[district]",
            "market": "filters[market]",
            "commodity": "filters[commodity]",
            "variety": "filters[variety]",
        }

        supplied_values = {
            "state": state,
            "district": district,
            "market": market,
            "commodity": commodity,
            "variety": variety,
        }

        for name, api_name in filters.items():

            value = supplied_values.get(name)

            if value and value.strip():
                params[api_name] = value.strip()

        status_code, data = await asyncio.to_thread(
            fetch_mandi_data,
            params,
        )

        if status_code != 200:

            logger.error(
                "Mandi provider returned HTTP status %s",
                status_code,
            )

            raise HTTPException(
                status_code=502,
                detail="Official mandi data service returned an error.",
            )

        if data.get("status") == "error":

            logger.error(
                "Mandi provider API error: %s",
                data.get("message", "Unknown provider error"),
            )

            raise HTTPException(
                status_code=502,
                detail="Official mandi data service returned an error.",
            )

        return {
            "title": (
                "Current Daily Price of Various Commodities "
                "from Various Markets (Mandi)"
            ),
            "records": data.get("records") or [],
            "total": int(data.get("total") or 0),
            "count": int(data.get("count") or 0),
            "limit": limit,
            "offset": offset,
            "updated_date": data.get("updated_date"),
        }

    except HTTPException:
        raise

    except Exception:

        logger.exception(
            "MANDI API REQUEST FAILED"
        )

        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve mandi prices from the official data service.",
        )


# --------------------------------------------------
# MANDI DISTRICTS
# --------------------------------------------------

@app.get("/mandi/districts")
async def get_mandi_districts(
    state: str = Query(..., min_length=1),
):

    try:

        api_key = get_mandi_api_key()

        districts = set()

        batch_size = 100
        max_records = 10000

        offset = 0
        total = 0

        while offset < max_records:

            params = {
                "api-key": api_key,
                "format": "json",
                "limit": str(batch_size),
                "offset": str(offset),
                "filters[state.keyword]": state.strip(),
            }

            status_code, data = await asyncio.to_thread(
                fetch_mandi_data,
                params,
            )

            if status_code != 200:

                raise HTTPException(
                    status_code=502,
                    detail="Unable to retrieve district data.",
                )

            if data.get("status") == "error":

                logger.error(
                    "District provider API error: %s",
                    data.get("message", "Unknown provider error"),
                )

                raise HTTPException(
                    status_code=502,
                    detail="Unable to retrieve district data.",
                )

            records = data.get("records") or []

            total = int(data.get("total") or 0)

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

        district_list = sorted(
            districts,
            key=str.casefold,
        )

        return {
            "state": state,
            "districts": district_list,
            "district_count": len(district_list),
            "total_records": total,
            "complete": (
                offset >= total
                or total <= max_records
            ),
        }

    except HTTPException:
        raise

    except Exception:

        logger.exception(
            "MANDI DISTRICTS REQUEST FAILED"
        )

        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve mandi districts.",
        )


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

        image = Image.open(
            io.BytesIO(image_bytes)
        )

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

        client = genai.Client(
            api_key=api_key
        )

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

        if not isinstance(
            result.get("crop_name"),
            str,
        ):

            result["crop_name"] = "Unknown"

        if not isinstance(
            result.get("possible_disease"),
            str,
        ):

            result["possible_disease"] = "Unknown"

        for field in [
            "visual_symptoms",
            "recommendations",
        ]:

            if not isinstance(
                result.get(field),
                list,
            ):

                result[field] = []

        for field in [
            "expert_advice",
            "disclaimer",
            "confidence_level",
        ]:

            if not isinstance(
                result.get(field),
                str,
            ):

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
