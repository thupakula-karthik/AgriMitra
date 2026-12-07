
"use client";

import { useEffect, useState } from "react";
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

const AI_API_URL = "http://127.0.0.1:8000";

export default function CropDoctorPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [crop, setCrop] = useState("Rice");
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadedPath, setUploadedPath] = useState("");
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreview("");
      return;
    }

    const imageUrl = URL.createObjectURL(selectedFile);
    setPreview(imageUrl);

    return () => URL.revokeObjectURL(imageUrl);
  }, [selectedFile]);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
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
      // STEP 1: Check authentication.

      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in before uploading your image.");
      }

      // STEP 2: Upload image to Supabase Storage.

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

      // STEP 3: Handle Other crop selection.

      if (crop === "Other") {
        setMessage(
          "Image saved securely in Supabase. AI diagnosis is currently available for Rice, Chilli, Tomato and Cotton."
        );
        return;
      }

      // STEP 4: Send image to Gemini through FastAPI.

      const formData = new FormData();

      formData.append("crop_name", crop);
      formData.append("file", selectedFile);

      const response = await fetch(`${AI_API_URL}/diagnose`, {
        method: "POST",
        body: formData,
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(
          responseData.detail || "AI diagnosis failed. Please try again."
        );
      }

      if (!responseData.success || !responseData.analysis) {
        throw new Error("Invalid response received from AI.");
      }

      // STEP 5: Display AI diagnosis.

      const analysis = responseData.analysis as DiagnosisResult;

      setDiagnosis(analysis);

      // STEP 6: Save diagnosis history in Supabase.

      const { error: historyError } = await supabase
        .from("crop_analyses")
        .insert({
          user_id: user.id,
          crop_name: crop,
          image_path: data.path,
          predicted_disease: analysis.possible_disease || "Uncertain",
          confidence: null,
          status:
            analysis.status === "uncertain"
              ? "uncertain"
              : "completed",
          result: analysis,
        });

      if (historyError) {
        console.error("Diagnosis history save error:", historyError);

        setMessage(
          "AI analysis completed, but saving diagnosis history failed: " +
            historyError.message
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
          Identify crop problems, understand symptoms and learn
          how to protect your crops.
        </p>
      </section>

      <section className="cropdoctor-content">
        <div className="cropdoctor-card">
          <h2>Upload Your Crop Image</h2>

          <p>
            Select a clear photograph of the affected leaf or crop.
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
            <option>Rice</option>
            <option>Chilli</option>
            <option>Tomato</option>
            <option>Cotton</option>
            <option>Other</option>
          </select>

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

              <p>Selected crop: {crop}</p>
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
              : "Analyze Crop Image"}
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
            <li>Take a clear photograph of the affected leaf.</li>
            <li>Use natural lighting.</li>
            <li>Keep the affected area visible.</li>
            <li>Avoid blurry or very dark images.</li>
            <li>Include the whole leaf when possible.</li>
          </ul>
        </aside>
      </section>

      {diagnosis && (
        <section className="cropdoctor-card">
          <h2>🌿 Crop Analysis Result</h2>

          <p>
            <strong>Selected Crop:</strong> {diagnosis.crop_name}
          </p>

          <p>
            <strong>Possible Disease:</strong>{" "}
            {diagnosis.possible_disease}
          </p>

          <p>
            <strong>Analysis Status:</strong> {diagnosis.status}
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
            {diagnosis.recommendations?.map((recommendation, index) => (
              <li key={index}>{recommendation}</li>
            ))}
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
