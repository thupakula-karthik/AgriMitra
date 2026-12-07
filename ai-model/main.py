
import os
import io
import json

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

app = FastAPI(
    title="AgriMitra CropDoctor AI",
    description="AI backend for Rice, Chilli, Tomato and Cotton",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://agrimitra-itfdsmjfu-karthik-3cc2.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
SUPPORTED_CROPS = ["Rice", "Chilli", "Tomato", "Cotton"]
ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"]
MAX_IMAGE_SIZE = 5 * 1024 * 1024

GEMINI_MODEL = "gemini-3.6-flash"


@app.get("/")
def home():
    return {
        "message": "AgriMitra AI backend is running!",
        "supported_crops": SUPPORTED_CROPS,
        "ai_status": "Gemini API connected"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


def validate_image(file_type, image_bytes):
    if file_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Upload a JPG, PNG or WEBP image."
        )

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image size must not exceed 5 MB."
        )

    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.verify()
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image."
        )


@app.post("/check-image")
async def check_image(
    crop_name: str,
    file: UploadFile = File(...)
):
    if crop_name not in SUPPORTED_CROPS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported crop. Select Rice, Chilli, Tomato or Cotton."
        )

    image_bytes = await file.read()
    validate_image(file.content_type, image_bytes)

    return {
        "crop_name": crop_name,
        "image_received": True,
        "image_size_bytes": len(image_bytes),
        "status": "pending",
        "message": "Image received successfully. Use /diagnose for Gemini AI analysis."
    }


@app.post("/diagnose")
async def diagnose_crop(
    crop_name: str = Form(...),
    file: UploadFile = File(...)
):
    if crop_name not in SUPPORTED_CROPS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported crop. Select Rice, Chilli, Tomato or Cotton."
        )

    image_bytes = await file.read()
    validate_image(file.content_type, image_bytes)

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured on the server."
        )

    prompt = f"""
You are an agricultural image-assistance system for Indian farmers.

The farmer selected this crop: {crop_name}.

Examine the attached image carefully.

IMPORTANT RULES:
1. First check whether the image shows the selected crop.
2. Look for visible disease symptoms, pests or other damage.
3. Never invent a disease or claim certainty without evidence.
4. If the image is unclear, the crop does not match, or evidence
   is insufficient, use status "uncertain".
5. Give possible explanations, not confirmed diagnoses.
6. Do not invent pesticide doses or chemical treatment instructions.
7. Recommend consulting a local agricultural officer or expert
   before applying pesticides.
8. Return ONLY valid JSON. Do not use Markdown code fences.

Use exactly this JSON structure:

{{
  "status": "possible or uncertain",
  "crop_name": "{crop_name}",
  "possible_disease": "Possible disease name or Unknown",
  "visual_symptoms": ["visible symptom 1", "visible symptom 2"],
  "confidence_level": "low, medium or high",
  "recommendations": ["practical recommendation 1"],
  "expert_advice": "When the farmer should contact an expert",
  "disclaimer": "AI suggestions are not a confirmed diagnosis."
}}

Use "possible" only when there is reasonable visible evidence.
Otherwise use "uncertain".
"""

    try:
        client = genai.Client(api_key=api_key)

        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type=file.content_type
        )

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[prompt, image_part],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2
            )
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        result = json.loads(response.text)

        if not isinstance(result, dict):
            raise ValueError("Invalid AI response format.")

        if result.get("status") not in ["possible", "uncertain"]:
            result["status"] = "uncertain"

        result["crop_name"] = crop_name

        return {
            "success": True,
            "ai_model": GEMINI_MODEL,
            "analysis": result
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Gemini diagnosis error:", str(error))

        raise HTTPException(
            status_code=502,
            detail="Crop analysis failed. Please try again later."
        )
