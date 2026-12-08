
const APP_VERSION = "1.0.1";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "https://agrimitratwo.vercel.app",
];

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";

  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };

  if (ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

function jsonResponse(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headers,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function validateImageSignature(bytes, mimeType) {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }

  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
    );
  }

  return false;
}

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

function getCropPrompt(selectedCrop) {
  let cropInstruction;

  if (
    ["auto detect", "other", "unknown"].includes(
      selectedCrop.toLowerCase()
    )
  ) {
    cropInstruction = `
The farmer has not specified the crop.

Identify the crop from the uploaded image if possible.
Do not assume the crop is Rice, Chilli, Tomato or Cotton.
Consider different crops, including fruits, vegetables,
cereals, pulses, oilseeds, flowers and other agricultural plants.
`;
  } else {
    cropInstruction = `
The farmer selected: ${selectedCrop}.

Check whether the image actually shows this crop.
If it does not match, identify the crop visible in the image
if possible and explain the mismatch in expert_advice.
Never force the selected crop name if the image shows something else.
`;
  }

  return `
You are AgriMitra CropDoctor, an agricultural image-assistance
system designed to help farmers in India.

YOUR MAIN TASKS:

1. Identify the crop visible in the image.
2. Examine visible leaves, stems, fruits, flowers and plant parts.
3. Look for visible disease symptoms, pest damage or
   nutrient-related symptoms where there is reasonable evidence.
4. Provide practical, general farming recommendations.

CROP IDENTIFICATION:

${cropInstruction}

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

{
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
}

Use status "possible" only when there is reasonable visible
evidence of a possible plant health problem.

Use status "uncertain" when the image is unclear, the crop
cannot be identified, or the evidence is insufficient.

For a healthy-looking plant, clearly state that no obvious
disease symptoms were observed. Do not invent a disease.

The crop_name field must contain the crop identified from
the image, not automatically the farmer's selected option.
`;
}

function normalizeAnalysis(result) {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error("Gemini returned an invalid analysis object.");
  }

  if (!["possible", "uncertain"].includes(result.status)) {
    result.status = "uncertain";
  }

  if (typeof result.crop_name !== "string") {
    result.crop_name = "Unknown";
  }

  if (typeof result.possible_disease !== "string") {
    result.possible_disease = "Unknown";
  }

  for (const field of ["visual_symptoms", "recommendations"]) {
    if (!Array.isArray(result[field])) {
      result[field] = [];
    }

    result[field] = result[field]
      .filter((item) => typeof item === "string")
      .slice(0, 10);
  }

  for (const field of [
    "expert_advice",
    "disclaimer",
    "confidence_level",
  ]) {
    if (typeof result[field] !== "string") {
      result[field] = "Please consult an agricultural expert.";
    }
  }

  return result;
}

async function diagnose(request, env, headers) {
  if (!env.GEMINI_API_KEY) {
    return jsonResponse(
      {
        success: false,
        detail: "Gemini API key is not configured in Cloudflare.",
      },
      503,
      headers
    );
  }

  const contentLength = Number(
    request.headers.get("Content-Length") || 0
  );

  if (contentLength > MAX_IMAGE_SIZE + 100000) {
    return jsonResponse(
      {
        success: false,
        detail: "Image size must not exceed 5 MB.",
      },
      413,
      headers
    );
  }

  let form;

  try {
    form = await request.formData();
  } catch {
    return jsonResponse(
      {
        success: false,
        detail: "Invalid image upload form.",
      },
      400,
      headers
    );
  }

  const file = form.get("file");

  const cropName =
    String(form.get("crop_name") || "Auto Detect").trim() ||
    "Auto Detect";

  if (!file || typeof file.arrayBuffer !== "function") {
    return jsonResponse(
      {
        success: false,
        detail: "Please upload a crop image.",
      },
      400,
      headers
    );
  }

  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  ) {
    return jsonResponse(
      {
        success: false,
        detail: "Upload a JPG, PNG or WEBP image.",
      },
      400,
      headers
    );
  }

  if (!file.size || file.size > MAX_IMAGE_SIZE) {
    return jsonResponse(
      {
        success: false,
        detail: "Image size must not exceed 5 MB.",
      },
      400,
      headers
    );
  }

  const imageBytes = new Uint8Array(await file.arrayBuffer());

  if (!validateImageSignature(imageBytes, file.type)) {
    return jsonResponse(
      {
        success: false,
        detail: "The uploaded file is not a valid image.",
      },
      400,
      headers
    );
  }

  const model = env.GEMINI_MODEL || DEFAULT_MODEL;

  const geminiUrl =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(model)}:generateContent`;

  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: getCropPrompt(cropName),
          },
          {
            inlineData: {
              mimeType: file.type,
              data: toBase64(imageBytes),
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
      maxOutputTokens: 2048,
    },
  };

  let geminiResponse;

  try {
    geminiResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    console.error(
      "Gemini connection failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        detail: "Could not connect to Gemini. Please try again.",
      },
      502,
      headers
    );
  }

  const responseText = await geminiResponse.text();

  let geminiData;

  try {
    geminiData = JSON.parse(responseText);
  } catch {
    console.error("Gemini returned a non-JSON response.");

    return jsonResponse(
      {
        success: false,
        detail: "Gemini returned an invalid response. Please try again.",
      },
      502,
      headers
    );
  }

  if (!geminiResponse.ok) {
    const providerMessage =
      geminiData?.error?.message || "Unknown Gemini API error";

    console.error(
      "Gemini API error:",
      geminiResponse.status,
      providerMessage.slice(0, 1000)
    );

    const status =
      geminiResponse.status === 429 ||
      geminiResponse.status === 503
        ? 503
        : 502;

    return jsonResponse(
      {
        success: false,
        detail:
          `Gemini API error (${geminiResponse.status}): ` +
          providerMessage.slice(0, 500),
      },
      status,
      headers
    );
  }

  const parts =
    geminiData?.candidates?.[0]?.content?.parts || [];

  const responseContent = parts
    .map((part) => part.text || "")
    .join("")
    .trim();

  if (!responseContent) {
    const reason =
      geminiData?.promptFeedback?.blockReason ||
      geminiData?.candidates?.[0]?.finishReason ||
      "No response text";

    return jsonResponse(
      {
        success: false,
        detail: `Gemini could not analyze this image: ${reason}.`,
      },
      502,
      headers
    );
  }

  let analysis;

  try {
    analysis = normalizeAnalysis(JSON.parse(responseContent));
  } catch (error) {
    console.error(
      "Gemini analysis parsing failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return jsonResponse(
      {
        success: false,
        detail:
          "Gemini returned an invalid diagnosis format. Please try again.",
      },
      502,
      headers
    );
  }

  return jsonResponse(
    {
      success: true,
      ai_model: model,
      analysis,
    },
    200,
    headers
  );
}

export default {
  async fetch(request, env) {
    const headers = getCorsHeaders(request);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers,
      });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      if (request.method !== "GET") {
        return jsonResponse(
          {
            success: false,
            detail: "Method not allowed.",
          },
          405,
          headers
        );
      }

      return jsonResponse(
        {
          success: true,
          service: "AgriMitra Gemini Worker",
          version: APP_VERSION,
          status: "healthy",
          model: env.GEMINI_MODEL || DEFAULT_MODEL,
        },
        200,
        headers
      );
    }

    if (url.pathname === "/diagnose") {
      if (request.method !== "POST") {
        return jsonResponse(
          {
            success: false,
            detail: "Use POST for image diagnosis.",
          },
          405,
          headers
        );
      }

      try {
        return await diagnose(request, env, headers);
      } catch (error) {
        console.error(
          "Crop diagnosis failed:",
          error instanceof Error ? error.message : "Unknown error"
        );

        return jsonResponse(
          {
            success: false,
            detail:
              error instanceof Error
                ? error.message
                : "Crop diagnosis failed. Please try again later.",
          },
          500,
          headers
        );
      }
    }

    return jsonResponse(
      {
        success: false,
        detail: "Endpoint not found.",
      },
      404,
      headers
    );
  },
};
