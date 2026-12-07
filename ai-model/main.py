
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
    description="AI-powered crop identification and disease analysis for multiple crops",
    version="3.0.0"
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

ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"]
MAX_IMAGE_SIZE = 5 * 1024 * 1024

GEMINI_MODEL = "gemini-3.6-flash"


@app.get("/")
def home():
    return {
        "message": "AgriMitra AI backend is running!",
        "supported_crops": "Multiple crop types - automatic identification",
        "features": [
            "Crop identification",
            "Possible disease identification",
            "Visual symptom analysis",
            "Farming recommendations"
        ],
        "ai_status": "Gemini API configured"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "version": "3.0.0"
    }


def validate_image(file_type, image_bytes):
    if file_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Upload a JPG, PNG or WEBP image."
        )

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty."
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
    crop_name: str = "Auto Detect",
    file: UploadFile = File(...)
):
    image_bytes = await file.read()

    validate_image(file.content_type, image_bytes)

    return {
        "crop_name": crop_name,
        "image_received": True,
        "image_size_bytes": len(image_bytes),
        "status": "pending",
        "message": "Image received successfully. Use /diagnose for AI analysis."
    }


@app.post("/diagnose")
async def diagnose_crop(
    crop_name: str = Form("Auto Detect"),
    file: UploadFile = File(...)
):
    image_bytes = await file.read()

    validate_image(file.content_type, image_bytes)

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured on the server."
        )

    selected_crop = (crop_name or "Auto Detect").strip()

    if not selected_crop:
        selected_crop = "Auto Detect"

    if selected_crop.lower() in ["auto detect", "other", "unknown"]:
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
2. Examine visible leaves, stems, fruits, flowers and other plant parts.
3. Look for visible disease symptoms, pest damage or nutrient-related
   symptoms where there is reasonable visual evidence.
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

        if not isinstance(result.get("crop_name"), str):
            result["crop_name"] = "Unknown"

        if not isinstance(result.get("possible_disease"), str):
            result["possible_disease"] = "Unknown"

        for field in ["visual_symptoms", "recommendations"]:
            if not isinstance(result.get(field), list):
                result[field] = []

        for field in ["expert_advice", "disclaimer", "confidence_level"]:
            if not isinstance(result.get(field), str):
                result[field] = "Please consult an agricultural expert."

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
            detail="AI diagnosis failed. Please try again later."
        )
