
import { useState } from "react";
import {
  ArrowRight, CheckCircle2, ClipboardList, FileImage,
  FileText, MapPin, Send, ShieldCheck, UploadCloud,
  AlertCircle, BrainCircuit
} from "lucide-react";
import "./CitizenPortal.css";

const API_URL = "http://127.0.0.1:8000";

const categories = [
  "Drainage & Waterlogging",
  "Water Supply (WATCO)",
  "Streetlight & Electrical",
  "Road Pothole & Surface",
  "Solid Waste Collection",
];

const wards = [
  "Ward 14", "Ward 3", "Ward 22", "Ward 27",
  "Ward 54", "Ward 19",
];

export default function CitizenPortal() {
  const [form, setForm] = useState({
    title: "",
    category: "Drainage & Waterlogging",
    ward: "Ward 14",
    location: "",
    description: "",
    citizen_name: "",
  });

  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setResult(null);
    setError("");
  }

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizen_name: form.citizen_name || undefined,
          title: form.title,
          description: form.description,
          category: form.category,
          ward: form.ward,
          location: form.location,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const detail = data.detail;
        throw new Error(
          typeof detail === "string"
            ? detail
            : JSON.stringify(detail || "Could not submit complaint.")
        );
      }

      setResult(data);
      setForm({
        title: "",
        category: "Drainage & Waterlogging",
        ward: "Ward 14",
        location: "",
        description: "",
        citizen_name: "",
      });
      setPhoto(null);
      setPhotoPreview("");
    } catch (err) {
      setError(
        err.message.includes("Failed to fetch")
          ? "Cannot connect to the backend. Check that the FastAPI server is running."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  const analysis = result?.analysis || {};
  const priority =
    analysis.priority?.priority ||
    analysis.priority ||
    analysis.classification?.priority ||
    "See analysis";
  const risk =
    analysis.sla_probability ??
    analysis.sla_prediction?.probability ??
    analysis.prediction?.sla_probability;

  return (
    <div className="citizen-page">
      <header className="citizen-nav">
        <a className="citizen-brand" href="/">
          <span className="brand-icon"><BrainCircuit size={21} /></span>
          <span>
            <strong>CivicPulse AI</strong>
            <small>Predict. Prioritize. Resolve.</small>
          </span>
        </a>

        <nav className="citizen-links">
          <a href="/">Overview</a>
          <a className="active" href="/citizen-portal">Citizen Portal</a>
          <a href="/#modules">Platform Modules</a>
        </nav>

        <a className="command-link" href="/#modules">
          Explore Platform <ArrowRight size={16} />
        </a>
      </header>

      <main className="citizen-main">
        <div className="citizen-heading">
          <div>
            <div className="eyebrow"><MapPin size={15} /> CITIZEN GRIEVANCE INTAKE</div>
            <h1>Report a Civic Issue</h1>
            <p>
              Tell us what is happening in your area. CivicPulse AI will
              analyse the complaint and provide decision-support insights.
            </p>
          </div>
          <span className="demo-label">
            <ShieldCheck size={15} /> Synthetic demonstration
          </span>
        </div>

        <div className="citizen-grid">
          <section className="complaint-panel">
            <div className="panel-heading">
              <div>
                <h2>Complaint Details</h2>
                <p>Fields marked with * are required.</p>
              </div>
              <FileText size={22} />
            </div>

            <form onSubmit={handleSubmit}>
              <label className="field">
                <span>Complaint Title *</span>
                <input
                  name="title"
                  value={form.title}
                  onChange={updateField}
                  placeholder="e.g. Drainage blockage near the main road"
                  maxLength={160}
                  required
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Issue Category *</span>
                  <select name="category" value={form.category} onChange={updateField}>
                    {categories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Ward *</span>
                  <select name="ward" value={form.ward} onChange={updateField}>
                    {wards.map((ward) => (
                      <option key={ward} value={ward}>{ward}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field">
                <span>Your Name <small>(optional)</small></span>
                <input
                  name="citizen_name"
                  value={form.citizen_name}
                  onChange={updateField}
                  placeholder="Enter your name"
                  maxLength={100}
                />
              </label>

              <label className="field">
                <span>Landmark / Street Location *</span>
                <div className="input-with-icon">
                  <MapPin size={17} />
                  <input
                    name="location"
                    value={form.location}
                    onChange={updateField}
                    placeholder="Enter a nearby landmark or street"
                    maxLength={250}
                    required
                  />
                </div>
              </label>

              <label className="field">
                <span>Detailed Description *</span>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  placeholder="Describe the issue, how long it has been happening, and any safety concerns..."
                  rows={5}
                  maxLength={2000}
                  required
                />
                <small className="character-count">
                  {form.description.length}/2000 characters
                </small>
              </label>

              <div className="field">
                <span>Photo Evidence <small>(optional)</small></span>
                <div className="upload-box">
                  {photoPreview ? (
                    <img className="photo-preview" src={photoPreview} alt="Selected complaint evidence" />
                  ) : (
                    <div className="upload-placeholder">
                      <UploadCloud size={27} />
                      <strong>Choose a photo</strong>
                      <small>JPG, PNG or other image formats</small>
                    </div>
                  )}
                  <label className="upload-button">
                    <FileImage size={16} />
                    {photo ? "Change Photo" : "Select Image"}
                    <input type="file" accept="image/*" onChange={handlePhoto} />
                  </label>
                  {photo && <small>{photo.name}</small>}
                </div>
                <small className="field-note">
                  Photo preview only. Image upload is not connected to the backend yet.
                </small>
              </div>

              {error && (
                <div className="form-message error-message">
                  <AlertCircle size={18} /> {error}
                </div>
              )}

              {result && (
                <div className="form-message success-message">
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>Complaint submitted successfully</strong>
                    <p>Complaint ID: <b>{result.complaint_id || "Created"}</b></p>
                    <p>{result.message || "Your complaint has been recorded."}</p>
                  </div>
                </div>
              )}

              <div className="form-footer">
                <span><ShieldCheck size={15} /> AI-assisted decision support</span>
                <button type="submit" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Complaint"}
                  {!loading && <Send size={17} />}
                </button>
              </div>
            </form>
          </section>

          <aside className="citizen-sidebar">
            <article className="triage-card">
              <div className="triage-title">
                <div className="triage-icon"><BrainCircuit size={21} /></div>
                <div>
                  <h2>AI Triage Preview</h2>
                  <small>BACKEND-POWERED ANALYSIS</small>
                </div>
              </div>

              {result ? (
                <>
                  <div className="triage-result">
                    <span>Predicted priority</span>
                    <strong>{String(priority)}</strong>
                  </div>
                  {risk !== undefined && risk !== null && (
                    <div className="triage-result">
                      <span>SLA breach probability</span>
                      <strong>
                        {typeof risk === "number"
                          ? `${(risk <= 1 ? risk * 100 : risk).toFixed(1)}%`
                          : String(risk)}
                      </strong>
                    </div>
                  )}
                  <p className="triage-disclaimer">
                    This is a model-generated estimate based on synthetic
                    demonstration data, not an official service commitment.
                  </p>
                </>
              ) : (
                <div className="triage-empty">
                  <ClipboardList size={34} />
                  <strong>Analysis appears after submission</strong>
                  <p>
                    Complete the complaint form and submit it to see the
                    backend's classification and SLA risk assessment.
                  </p>
                </div>
              )}
            </article>

            <article className="info-card">
              <h3>What happens next?</h3>
              <div className="info-step">
                <span>01</span>
                <div><strong>Complaint intake</strong><p>Your report is recorded in the demo system.</p></div>
              </div>
              <div className="info-step">
                <span>02</span>
                <div><strong>AI-assisted analysis</strong><p>The backend evaluates category, priority and SLA risk.</p></div>
              </div>
              <div className="info-step">
                <span>03</span>
                <div><strong>Human review</strong><p>Recommendations require authorised human review.</p></div>
              </div>
            </article>

            <div className="notice-card">
              <ShieldCheck size={18} />
              <p>
                <strong>Prototype notice</strong>
                This is a student demonstration using synthetic data. It is
                not an official Bhubaneswar municipal complaint portal.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
