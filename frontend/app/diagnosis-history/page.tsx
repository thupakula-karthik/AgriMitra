
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";

interface DiagnosisResult {
  status?: string;
  crop_name?: string;
  possible_disease?: string;
  confidence_level?: string;
  visual_symptoms?: string[];
  recommendations?: string[];
  expert_advice?: string;
  disclaimer?: string;
}

interface DiagnosisRecord {
  id: string;
  crop_name: string;
  image_path: string;
  predicted_disease: string | null;
  confidence: number | null;
  status: string;
  result: DiagnosisResult | null;
  created_at: string;
  imageUrl?: string;
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f5f8f3",
    padding: "30px 16px 60px",
    color: "#243326",
  },
  container: {
    maxWidth: "1100px",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "28px",
  },
  heading: {
    fontSize: "30px",
    fontWeight: 800,
    margin: 0,
    color: "#205c35",
  },
  subtitle: {
    color: "#647568",
    marginTop: "7px",
    fontSize: "14px",
  },
  backButton: {
    background: "#e4eee4",
    color: "#205c35",
    border: "none",
    borderRadius: "9px",
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 700,
    textDecoration: "none",
  },
  filters: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
    marginBottom: "18px",
    background: "#ffffff",
    padding: "17px",
    borderRadius: "14px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d5dfd5",
    borderRadius: "8px",
    fontSize: "14px",
    background: "#fff",
    color: "#243326",
  },
  secondaryButton: {
    padding: "11px 15px",
    border: "1px solid #cbd8cb",
    borderRadius: "8px",
    background: "#f3f7f2",
    color: "#31583a",
    cursor: "pointer",
    fontWeight: 600,
  },
  count: {
    color: "#617264",
    fontSize: "14px",
    margin: "15px 0",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
    gap: "18px",
  },
  card: {
    background: "#fff",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow: "0 3px 13px rgba(0,0,0,0.06)",
    border: "1px solid #e6ece4",
  },
  cardImage: {
    width: "100%",
    height: "190px",
    objectFit: "cover",
    background: "#e9eee8",
    display: "block",
  },
  cardBody: {
    padding: "17px",
  },
  cropName: {
    fontSize: "19px",
    fontWeight: 800,
    color: "#245c35",
    margin: "0 0 8px",
  },
  disease: {
    fontSize: "15px",
    fontWeight: 700,
    margin: "8px 0",
    color: "#334b37",
  },
  muted: {
    fontSize: "13px",
    color: "#718074",
    margin: "7px 0",
  },
  badge: {
    display: "inline-block",
    padding: "5px 10px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 700,
    textTransform: "capitalize",
    background: "#e6f3e8",
    color: "#28633a",
  },
  cardActions: {
    display: "flex",
    gap: "9px",
    marginTop: "15px",
    flexWrap: "wrap",
  },
  primaryButton: {
    flex: 1,
    padding: "10px 12px",
    border: "none",
    borderRadius: "8px",
    background: "#28733d",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  deleteButton: {
    padding: "10px 13px",
    border: "none",
    borderRadius: "8px",
    background: "#fff0f0",
    color: "#b42318",
    cursor: "pointer",
    fontWeight: 700,
  },
  message: {
    padding: "13px 15px",
    borderRadius: "9px",
    background: "#edf5ed",
    color: "#285d35",
    marginBottom: "16px",
    fontSize: "14px",
  },
  error: {
    padding: "13px 15px",
    borderRadius: "9px",
    background: "#fff0f0",
    color: "#a52b2b",
    marginBottom: "16px",
    fontSize: "14px",
  },
  empty: {
    textAlign: "center",
    padding: "50px 20px",
    background: "#fff",
    borderRadius: "14px",
    color: "#657568",
  },
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.60)",
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "15px",
  },
  modal: {
    background: "#fff",
    width: "100%",
    maxWidth: "760px",
    maxHeight: "90vh",
    overflowY: "auto",
    borderRadius: "15px",
    padding: "25px",
    boxSizing: "border-box",
  },
  modalTitle: {
    fontSize: "23px",
    color: "#205c35",
    margin: "0 0 18px",
  },
  sectionTitle: {
    fontSize: "17px",
    fontWeight: 800,
    color: "#315d39",
    margin: "22px 0 8px",
  },
  reportText: {
    color: "#455448",
    lineHeight: 1.7,
    fontSize: "14px",
    whiteSpace: "pre-wrap",
  },
  modalActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "22px",
  },
};

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}

export default function DiagnosisHistoryPage() {
  const supabase = createClient();

  const [records, setRecords] = useState<DiagnosisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedRecord, setSelectedRecord] =
    useState<DiagnosisRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [cropFilter, setCropFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [deleteTarget, setDeleteTarget] =
    useState<DiagnosisRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadHistory() {
    setLoading(true);
    setErrorMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      const { data, error } = await supabase
        .from("crop_analyses")
        .select(
          "id, crop_name, image_path, predicted_disease, confidence, status, result, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const history = (data || []) as DiagnosisRecord[];

      const recordsWithImages = await Promise.all(
        history.map(async (record) => {
          if (!record.image_path) return record;

          const { data: signedImage, error: imageError } =
            await supabase.storage
              .from("crop-images")
              .createSignedUrl(record.image_path, 3600);

          if (imageError || !signedImage) return record;

          return {
            ...record,
            imageUrl: signedImage.signedUrl,
          };
        })
      );

      setRecords(recordsWithImages);
    } catch (error) {
      console.error("History loading error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load diagnosis history."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
    // Load the signed-in user's diagnosis history when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        !search ||
        record.crop_name.toLowerCase().includes(search) ||
        (record.predicted_disease || "").toLowerCase().includes(search);

      const matchesCrop =
        cropFilter === "All" || record.crop_name === cropFilter;

      const matchesStatus =
        statusFilter === "All" || record.status === statusFilter;

      return matchesSearch && matchesCrop && matchesStatus;
    });
  }, [records, searchTerm, cropFilter, statusFilter]);

  function clearFilters() {
    setSearchTerm("");
    setCropFilter("All");
    setStatusFilter("All");
  }

  function downloadPDF() {
    if (!selectedRecord) return;
    window.print();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setMessage("");
    setErrorMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please log in again.");

      const { data: deletedRecord, error: deleteError } = await supabase
        .from("crop_analyses")
        .delete()
        .eq("id", deleteTarget.id)
        .eq("user_id", user.id)
        .select("id, image_path")
        .maybeSingle();

      if (deleteError) throw deleteError;

      if (!deletedRecord) {
        throw new Error(
          "The record was not deleted. Please refresh and try again."
        );
      }

      // Remove the database record from the displayed history.
      setRecords((current) =>
        current.filter((record) => record.id !== deleteTarget.id)
      );

      if (selectedRecord?.id === deleteTarget.id) {
        setSelectedRecord(null);
      }

      setDeleteTarget(null);
      setMessage("Diagnosis record deleted successfully.");

      // Also remove its image from private Supabase Storage.
      if (deletedRecord.image_path) {
        const { error: storageError } = await supabase.storage
          .from("crop-images")
          .remove([deletedRecord.image_path]);

        if (storageError) {
          console.error("Image cleanup error:", storageError);
          setMessage(
            "Diagnosis record deleted. Its stored image could not be removed."
          );
        }
      }
    } catch (error) {
      console.error("Delete error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete this diagnosis."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header} className="print-hide">
          <div>
            <h1 style={styles.heading}>Diagnosis History</h1>
            <p style={styles.subtitle}>
              View and manage your saved CropDoctor reports.
            </p>
          </div>

          <a href="/dashboard" style={styles.backButton}>
            ← Back to Dashboard
          </a>
        </header>

        {message && (
          <div style={styles.message} className="print-hide">
            {message}
          </div>
        )}

        {errorMessage && (
          <div style={styles.error} className="print-hide">
            {errorMessage}
          </div>
        )}

        <section style={styles.filters} className="print-hide">
          <input
            type="text"
            placeholder="Search crop or disease..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            style={styles.input}
          />

          <select
            value={cropFilter}
            onChange={(event) => setCropFilter(event.target.value)}
            style={styles.input}
          >
            <option value="All">All Crops</option>
            <option value="Rice">Rice</option>
            <option value="Chilli">Chilli</option>
            <option value="Tomato">Tomato</option>
            <option value="Cotton">Cotton</option>
            <option value="Other">Other</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            style={styles.input}
          >
            <option value="All">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="uncertain">Uncertain</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            style={styles.secondaryButton}
          >
            Clear Filters
          </button>
        </section>

        <p style={styles.count} className="print-hide">
          Showing {filteredRecords.length} of {records.length} saved analyses
        </p>

        {loading ? (
          <div style={styles.empty}>
            <p>Loading your diagnosis history...</p>
          </div>
        ) : records.length === 0 ? (
          <div style={styles.empty}>
            <h2>No Diagnosis History Yet</h2>
            <p>
              Your saved CropDoctor reports will appear here after your first
              diagnosis.
            </p>
            <a href="/crop-doctor" style={styles.backButton}>
              Open CropDoctor
            </a>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div style={styles.empty}>
            <h2>No Matching Records</h2>
            <p>Try changing your search or filters.</p>
            <button
              type="button"
              onClick={clearFilters}
              style={styles.secondaryButton}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <section style={styles.grid} className="print-hide">
            {filteredRecords.map((record) => (
              <article key={record.id} style={styles.card}>
                {record.imageUrl ? (
                  <img
                    src={record.imageUrl}
                    alt={`${record.crop_name} diagnosis`}
                    style={styles.cardImage}
                  />
                ) : (
                  <div
                    style={{
                      ...styles.cardImage,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#718074",
                    }}
                  >
                    Image unavailable
                  </div>
                )}

                <div style={styles.cardBody}>
                  <h2 style={styles.cropName}>{record.crop_name}</h2>

                  <p style={styles.disease}>
                    Possible Disease:{" "}
                    {record.predicted_disease || "Not identified"}
                  </p>

                  <p style={styles.muted}>
                    Confidence:{" "}
                    {record.result?.confidence_level || "Not available"}
                  </p>

                  <p style={styles.muted}>
                    Date: {formatDate(record.created_at)}
                  </p>

                  <span style={styles.badge}>
                    {statusLabel(record.status)}
                  </span>

                  <div style={styles.cardActions}>
                    <button
                      type="button"
                      style={styles.primaryButton}
                      onClick={() => {
                        setSelectedRecord(record);
                        setMessage("");
                        setErrorMessage("");
                      }}
                    >
                      View Full Report
                    </button>

                    <button
                      type="button"
                      style={styles.deleteButton}
                      onClick={() => setDeleteTarget(record)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>

      {/* FULL DIAGNOSIS REPORT MODAL */}
      {selectedRecord && (
        <div
          style={styles.backdrop}
          className="print-backdrop"
          onClick={() => setSelectedRecord(null)}
        >
          <section
            style={styles.modal}
            className="print-report"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="print-hide">
              <h2 style={styles.modalTitle}>🌿 Full Diagnosis Report</h2>
            </div>

            <h3 style={styles.sectionTitle}>Crop Information</h3>
            <p style={styles.reportText}>
              Crop: {selectedRecord.crop_name}
              {"\n"}
              Possible Disease:{" "}
              {selectedRecord.result?.possible_disease ||
                selectedRecord.predicted_disease ||
                "Not identified"}
              {"\n"}
              Confidence Level:{" "}
              {selectedRecord.result?.confidence_level || "Not available"}
              {"\n"}
              Status: {statusLabel(selectedRecord.status)}
              {"\n"}
              Date: {formatDate(selectedRecord.created_at)}
            </p>

            {selectedRecord.imageUrl && (
              <div style={{ marginTop: "16px" }}>
                <img
                  src={selectedRecord.imageUrl}
                  alt="Uploaded crop"
                  style={{
                    width: "100%",
                    maxWidth: "420px",
                    maxHeight: "300px",
                    objectFit: "contain",
                    borderRadius: "10px",
                    background: "#f1f4f0",
                  }}
                />
              </div>
            )}

            <h3 style={styles.sectionTitle}>Visual Symptoms</h3>
            {selectedRecord.result?.visual_symptoms?.length ? (
              <ul style={styles.reportText}>
                {selectedRecord.result.visual_symptoms.map((symptom, index) => (
                  <li key={index}>{symptom}</li>
                ))}
              </ul>
            ) : (
              <p style={styles.reportText}>No symptoms recorded.</p>
            )}

            <h3 style={styles.sectionTitle}>Recommendations</h3>
            {selectedRecord.result?.recommendations?.length ? (
              <ul style={styles.reportText}>
                {selectedRecord.result.recommendations.map(
                  (recommendation, index) => (
                    <li key={index}>{recommendation}</li>
                  )
                )}
              </ul>
            ) : (
              <p style={styles.reportText}>
                No recommendations recorded.
              </p>
            )}

            <h3 style={styles.sectionTitle}>Expert Advice</h3>
            <p style={styles.reportText}>
              {selectedRecord.result?.expert_advice ||
                "No expert advice recorded."}
            </p>

            <h3 style={styles.sectionTitle}>Important Disclaimer</h3>
            <p style={styles.reportText}>
              {selectedRecord.result?.disclaimer ||
                "This is a preliminary AI-assisted assessment, not a confirmed diagnosis. Consult a qualified agricultural expert before taking treatment decisions."}
            </p>

            <div style={styles.modalActions} className="print-hide">
              <button
                type="button"
                onClick={downloadPDF}
                style={styles.primaryButton}
              >
                Download PDF
              </button>

              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                style={styles.secondaryButton}
              >
                Close Report
              </button>
            </div>
          </section>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          style={styles.backdrop}
          className="print-hide"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <section
            style={{
              ...styles.modal,
              maxWidth: "430px",
              textAlign: "center",
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 style={{ color: "#a52b2b", marginTop: 0 }}>
              Delete Diagnosis?
            </h2>

            <p style={{ color: "#536256", lineHeight: 1.6 }}>
              Are you sure you want to delete the {deleteTarget.crop_name}{" "}
              diagnosis record? This action cannot be undone.
            </p>

            <div style={styles.modalActions}>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                style={styles.secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                style={{
                  ...styles.deleteButton,
                  flex: 1,
                  opacity: deleting ? 0.6 : 1,
                }}
              >
                {deleting ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </section>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 15mm;
          }

          body * {
            visibility: hidden !important;
          }

          .print-report,
          .print-report * {
            visibility: visible !important;
          }

          .print-report {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: white !important;
            color: black !important;
          }

          .print-backdrop {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
          }

          .print-hide {
            display: none !important;
          }

          .print-report img {
            max-width: 100% !important;
            page-break-inside: avoid !important;
          }

          .print-report h2,
          .print-report h3 {
            page-break-after: avoid;
          }

          .print-report li,
          .print-report p {
            page-break-inside: avoid;
          }
        }
      `}</style>
    </main>
  );
}
