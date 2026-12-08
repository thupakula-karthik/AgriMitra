
"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { createClient } from "../../lib/supabase/client";

interface DiagnosisResult {
  status: string;
  crop_name: string;
  possible_disease: string;
  visual_symptoms: string[];
  confidence_level: string;
  recommendations: string[];
  expert_advice: string;
  disclaimer: string;
}

interface GeminiResponse {
  success?: boolean;
  ai_model?: string;
  analysis?: DiagnosisResult;
  detail?: string;
  error?: string;
}

const GEMINI_WORKER_URL =
  "https://agrimitra-gemini-api.kchary7981.workers.dev";

export default function CropDoctorPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [crop, setCrop] = useState("Auto Detect");
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadedPath, setUploadedPath] = useState("");
  const [diagnosis, setDiagnosis] =
    useState<DiagnosisResult | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const imageUrl = URL.createObjectURL(selectedFile);
    setPreview(imageUrl);

    return () => URL.revokeObjectURL(imageUrl);
  }, [selectedFile]);

  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    setMessage("");
    setUploadedPath("");
    setDiagnosis(null);
    setSelectedFile(null);

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage("Please select a JPG, PNG or WEBP image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image size must be less than 5 MB.");
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
    setMessage("Image selected successfully!");
  }

  async function handleUpload() {
    if (!selectedFile) {
      setMessage("Please select a crop image first.");
      return;
    }

    setUploading(true);
    setMessage("");
    setDiagnosis(null);
    setUploadedPath("");

    try {
      const supabase = createClient();

      // STEP 1: Verify Supabase authentication.

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in before uploading your image.");
      }

      // STEP 2: Upload the image to Supabase Storage.

      const extension = selectedFile.type.split("/")[1];
      const filePath = `${user.id}/${Date.now()}.${extension}`;

      const { data, error } = await supabase.storage
        .from("crop-images")
        .upload(filePath, selectedFile, {
          contentType: selectedFile.type,
          upsert: false,
        });

      if (error) {
        throw new Error("Image upload failed: " + error.message);
      }

      setUploadedPath(data.path);

      // STEP 3: Send the image directly to Cloudflare Gemini.

      const formData = new FormData();

      formData.append("crop_name", crop);
      formData.append("file", selectedFile);

      const response = await fetch(
        `${GEMINI_WORKER_URL}/diagnose`,
        {
          method: "POST",
          body: formData,
        }
      );

      let responseData: GeminiResponse;

      try {
        responseData = await response.json();
      } catch {
        throw new Error(
          `Invalid response from Gemini Worker (HTTP ${response.status}).`
        );
      }

      if (!response.ok) {
        throw new Error(
          responseData.detail ||
          responseData.error ||
          `Gemini diagnosis failed (HTTP ${response.status}).`
        );
      }

      if (!responseData.success || !responseData.analysis) {
        throw new Error(
          responseData.detail ||
          responseData.error ||
          "Invalid response received from Gemini AI."
        );
      }

      // STEP 4: Display the diagnosis.

      const analysis = responseData.analysis;

      setDiagnosis(analysis);

      // STEP 5: Save diagnosis history in Supabase.

      const identifiedCrop =
        analysis.crop_name || crop || "Unknown";

      const { error: historyError } = await supabase
        .from("crop_analyses")
        .insert({
          user_id: user.id,
          crop_name: identifiedCrop,
          image_path: data.path,
          predicted_disease:
            analysis.possible_disease || "Uncertain",
          confidence: null,
          status:
            analysis.status === "uncertain"
              ? "uncertain"
              : "completed",
          result: analysis,
        });

      if (historyError) {
        const errorDetails = [
          historyError.message,
          historyError.details,
          historyError.hint,
          historyError.code,
        ]
          .filter(Boolean)
          .join(" | ");

        console.error("SUPABASE HISTORY ERROR:", errorDetails);

        setMessage(
          "AI diagnosis completed, but history saving failed: " +
          (errorDetails || "Unknown database error")
        );
      } else {
        setMessage(
          "AI analysis completed successfully! Diagnosis saved in your history."
        );
      }
    } catch (error) {
      console.error("CropDoctor error:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      setMessage(errorMessage);
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="cropdoctor-page">
      <header className="cropdoctor-header">
        <a href="/" className="cropdoctor-logo">
          🌱 AgriMitra
        </a>

        <a href="/dashboard" className="cropdoctor-back">
          ← Dashboard
        </a>
      </header>

      <section className="cropdoctor-hero">
        <span>🌿 AI-POWERED AGRICULTURE</span>

        <h1>CropDoctor</h1>

        <p>
          Identify crops, analyze possible plant diseases and
          learn how to protect your crops.
        </p>
      </section>

      <section className="cropdoctor-content">
        <div className="cropdoctor-card">
          <h2>Upload Your Crop Image</h2>

          <p>
            Select your crop or let AI automatically identify it.
          </p>

          <label htmlFor="crop-select">Select Crop</label>

          <select
            id="crop-select"
            value={crop}
            onChange={(e) => {
              setCrop(e.target.value);
              setUploadedPath("");
              setMessage("");
              setDiagnosis(null);
            }}
          >
            <option value="Auto Detect">
              Auto Detect Crop (Recommended)
            </option>

            <optgroup label="Cereals">
              <option>Rice</option>
              <option>Wheat</option>
              <option>Maize</option>
              <option>Millet</option>
            </optgroup>

            <optgroup label="Vegetables">
              <option>Chilli</option>
              <option>Tomato</option>
              <option>Brinjal</option>
              <option>Potato</option>
              <option>Onion</option>
              <option>Okra</option>
              <option>Cabbage</option>
              <option>Cauliflower</option>
            </optgroup>

            <optgroup label="Fruits">
              <option>Mango</option>
              <option>Banana</option>
              <option>Grapes</option>
              <option>Papaya</option>
              <option>Citrus</option>
              <option>Guava</option>
            </optgroup>

            <optgroup label="Pulses and Oilseeds">
              <option>Groundnut</option>
              <option>Soybean</option>
              <option>Chickpea</option>
              <option>Green Gram</option>
              <option>Pigeon Pea</option>
              <option>Sunflower</option>
            </optgroup>

            <optgroup label="Other Crops">
              <option>Cotton</option>
              <option>Sugarcane</option>
              <option>Other</option>
            </optgroup>
          </select>

          <p className="cropdoctor-note">
            Don't see your crop? Choose Auto Detect or Other.
            AI will attempt to identify the plant from the image.
          </p>

          <label htmlFor="crop-image" className="upload-area">
            <span className="upload-icon">📷</span>

            <strong>Choose Crop Image</strong>

            <span>Click here to select a photograph</span>

            <small>JPG, PNG or WEBP · Maximum 5 MB</small>
          </label>

          <input
            id="crop-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            className="crop-file-input"
          />

          {preview && (
            <div className="crop-preview">
              <h3>Image Preview</h3>

              <img src={preview} alt="Selected crop" />

              <p>{selectedFile?.name}</p>

              <p>
                Selected crop:{" "}
                {crop === "Auto Detect" ? "AI will identify" : crop}
              </p>
            </div>
          )}

          <button
            className="crop-analyze-button"
            onClick={handleUpload}
            type="button"
            disabled={uploading || !selectedFile}
          >
            {uploading
              ? "Uploading and Analyzing..."
              : "Identify Crop & Analyze"}
          </button>

          {message && (
            <p className="cropdoctor-message" role="status">
              {message}
            </p>
          )}

          {uploadedPath && (
            <p className="cropdoctor-message">
              Image saved securely in Supabase.
            </p>
          )}
        </div>

        <aside className="cropdoctor-tips">
          <h3>📸 Tips for a Good Photograph</h3>

          <ul>
            <li>Take a clear photograph of the plant.</li>
            <li>Capture affected leaves or fruits closely.</li>
            <li>Use natural lighting.</li>
            <li>Avoid blurry or very dark images.</li>
            <li>Include the whole leaf when possible.</li>
          </ul>

          <h3>🌾 Multiple Crop Support</h3>

          <p>
            CropDoctor can attempt to identify different cereals,
            vegetables, fruits, pulses, oilseeds and other crops.
          </p>
        </aside>
      </section>

      {diagnosis && (
        <section className="cropdoctor-card">
          <h2>🌿 Crop Analysis Result</h2>

          <p>
            <strong>Identified Crop:</strong>{" "}
            {diagnosis.crop_name}
          </p>

          <p>
            <strong>Possible Disease:</strong>{" "}
            {diagnosis.possible_disease}
          </p>

          <p>
            <strong>Analysis Status:</strong>{" "}
            {diagnosis.status}
          </p>

          <p>
            <strong>Confidence Level:</strong>{" "}
            {diagnosis.confidence_level}
          </p>

          <h3>Visual Symptoms</h3>

          <ul>
            {diagnosis.visual_symptoms?.map((symptom, index) => (
              <li key={index}>{symptom}</li>
            ))}
          </ul>

          <h3>Recommendations</h3>

          <ul>
            {diagnosis.recommendations?.map(
              (recommendation, index) => (
                <li key={index}>{recommendation}</li>
              )
            )}
          </ul>

          <h3>Expert Advice</h3>

          <p>{diagnosis.expert_advice}</p>

          <p className="cropdoctor-note">
            ⚠️ {diagnosis.disclaimer}
          </p>
        </section>
      )}

      <p className="cropdoctor-note">
        AI suggestions are preliminary and are not a confirmed
        diagnosis. Consult a local agricultural expert before
        applying pesticides or other chemical treatments.
      </p>
    </main>
  );
}
