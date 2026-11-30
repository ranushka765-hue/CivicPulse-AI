
import {
  Network,
  ArrowRight,
  Building2,
  LayoutDashboard,
  MessageSquarePlus,
  ShieldCheck,
  AlertTriangle,
  X,
  CheckCircle2,
  FileText,
  BrainCircuit,
  SlidersHorizontal,
  ChartNoAxesCombined,
  ArrowUpRight,
  Activity,
  MapPin,
} from "lucide-react";

import "./App.css";

const modules = [
  {
    icon: FileText,
    title: "Citizen Intake Portal",
    description:
      "Structured grievance reporting with ward, category and location details.",
    link: "#citizen-portal",
    label: "Open Portal",
    color: "blue",
  },
  {
    icon: BrainCircuit,
    title: "SLA Risk & Intelligence",
    description:
      "Explore complaint classification, duplicate detection and SLA risk explanations.",
    link: "#intelligence",
    label: "Explore Intelligence",
    color: "teal",
  },
  {
    icon: SlidersHorizontal,
    title: "Intervention Simulator",
    description:
      "Compare potential department assignments and escalation strategies.",
    link: "#simulator",
    label: "Simulation Module",
    color: "amber",
    planned: true,
  },
  {
    icon: ChartNoAxesCombined,
    title: "Ward & Department Analytics",
    description:
      "Explore complaint patterns, department workload and ward-level trends.",
    link: "#analytics",
    label: "View Analytics",
    color: "green",
  },
];

function App() {
  return (
    <div className="site-wrapper">
      {/* NAVIGATION */}
      <header className="site-header">
        <div className="nav-container">
          <a href="#home" className="brand">
            <div className="brand-icon">
              <Network size={22} />
            </div>

            <div className="brand-copy">
              <strong>CivicPulse AI</strong>
              <span>Predict. Prioritize. Resolve.</span>
            </div>
          </a>

          <nav className="main-nav">
            <a className="active" href="#home">Overview</a>
            <a href="#citizen-portal">Citizen Portal</a>
            <a href="#command-centre">Command Centre</a>
            <a href="#analytics">Analytics</a>
          </nav>

          <div className="nav-actions">
            <a href="#citizen-portal" className="nav-report">
              Report Issue
            </a>
            <a href="#command-centre" className="button button-blue nav-cta">
              Get Started <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </header>

      <main id="home">
        {/* HERO */}
        <section className="hero-section">
          <div className="hero-container">
            <div className="hero-copy">
              <div className="prototype-badge">
                <Building2 size={15} />
                <span>Bhubaneswar Civic Intelligence • Prototype</span>
              </div>

              <h1>
                Prevent municipal SLA breaches
                <span> before citizens feel the delay.</span>
              </h1>

              <p className="hero-description">
                CivicPulse AI transforms municipal grievance management
                into a proactive intelligence system. Identify SLA risks,
                discover related complaints and support smarter
                intervention decisions.
              </p>

              <div className="hero-actions">
                <a href="#command-centre" className="button button-blue button-large">
                  <LayoutDashboard size={19} />
                  Explore Command Centre
                  <ArrowRight size={17} />
                </a>

                <a href="#citizen-portal" className="button button-outline button-large">
                  <MessageSquarePlus size={18} />
                  Citizen Portal
                </a>
              </div>

              <div className="hero-stats">
                <div>
                  <strong>1,500+</strong>
                  <span>Synthetic complaint records</span>
                </div>

                <div>
                  <strong>20</strong>
                  <span>Illustrative wards</span>
                </div>

                <div>
                  <strong>Human-led</strong>
                  <span>Decision support</span>
                </div>
              </div>
            </div>

            {/* HERO VISUAL */}
            <div className="hero-visual">
              <div className="visual-topbar">
                <div className="visual-heading">
                  <span className="live-dot"></span>
                  <span>INTELLIGENCE OVERVIEW</span>
                </div>
                <span className="demo-tag">DEMO DATA</span>
              </div>

              <div className="city-visual">
                <img
                  src="https://lh3.googleusercontent.com/aida/ALJJyrBFTMsSqc4JOeUJqVnBQTp8e_S4JNrEBnNE1Y3o6wSgiDNZvzG4KhG-ZJokI4aMhsZIZGh4cnErN7lwsO8bCc8Fi1SWWqJctlQpFNf4oz4C-Mm9YKp6Mt2bT50BRNabN4OMX8iBScgxDCSMn_Lmuj7zneUjuBlu_nR7ZT8uvBu3RbQKNreaY1kFzpz5rC_nseowptwirrMEioFsCbRn5derOUVWKbwtOH7mARe7ZIjnCQIWCnFVXviO"
                  alt="Illustrative smart city infrastructure network"
                />

                <div className="visual-overlay">
                  <div className="overlay-icon">
                    <Activity size={18} />
                  </div>
                  <div>
                    <strong>Civic Intelligence Engine</strong>
                    <span>Predictive decision-support prototype</span>
                  </div>
                </div>
              </div>

              <div className="visual-footer">
                <div>
                  <ShieldCheck size={17} />
                  <span>Synthetic Demonstration Environment</span>
                </div>
                <span>NOT LIVE MUNICIPAL DATA</span>
              </div>
            </div>
          </div>
        </section>

        {/* PROBLEM AND SOLUTION */}
        <section className="problem-section">
          <div className="problem-grid">
            <article className="info-card problem-card">
              <div className="card-eyebrow red">
                <AlertTriangle size={19} />
                THE OPERATIONAL PROBLEM
              </div>

              <h2>
                Reactive grievance systems identify bottlenecks after
                delays have already happened.
              </h2>

              <p>
                Complaints involving drainage, water supply, roads and
                public infrastructure can overlap. When each report is
                handled in isolation, connected problems may remain
                unnoticed.
              </p>

              <ul>
                <li>
                  <X size={18} />
                  <span>Siloed department routing can delay coordinated fixes.</span>
                </li>
                <li>
                  <X size={18} />
                  <span>Related complaints may be treated as isolated tickets.</span>
                </li>
              </ul>
            </article>

            <article className="info-card solution-card">
              <div className="card-eyebrow teal">
                <BrainCircuit size={20} />
                THE CIVICPULSE AI SOLUTION
              </div>

              <h2>
                Move from reactive ticket handling to predictive
                civic intelligence.
              </h2>

              <p>
                CivicPulse AI combines complaint analysis, duplicate
                detection, SLA risk estimation and explainable
                recommendations to help supervisors make informed decisions.
              </p>

              <ul>
                <li>
                  <CheckCircle2 size={18} />
                  <span>AI-assisted complaint classification and risk scoring.</span>
                </li>
                <li>
                  <CheckCircle2 size={18} />
                  <span>Transparent recommendations with human oversight.</span>
                </li>
              </ul>
            </article>
          </div>
        </section>

        {/* PLATFORM MODULES */}
        <section className="modules-section" id="modules">
          <div className="modules-container">
            <div className="section-heading">
              <div>
                <span className="section-eyebrow">PLATFORM MODULES</span>
                <h2>End-to-end grievance intelligence</h2>
                <p>
                  One platform connecting citizen reporting, AI analysis
                  and administrative decision support.
                </p>
              </div>

              <a href="#intelligence" className="explore-link">
                Explore AI Intelligence <ArrowUpRight size={17} />
              </a>
            </div>

            <div className="module-grid">
              {modules.map((module) => {
                const Icon = module.icon;

                return (
                  <a
                    href={module.link}
                    className="module-card"
                    key={module.title}
                  >
                    <div className={`module-icon ${module.color}`}>
                      <Icon size={22} />
                    </div>

                    {module.planned && (
                      <span className="module-status">Planned module</span>
                    )}

                    <h3>{module.title}</h3>
                    <p>{module.description}</p>

                    <span className="module-link">
                      {module.label} <ArrowRight size={16} />
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </section>

        {/* TRUST / DISCLOSURE */}
        <section className="trust-section">
          <div className="trust-inner">
            <div className="trust-icon">
              <ShieldCheck size={25} />
            </div>
            <div>
              <h3>Explainable AI. Human-controlled decisions.</h3>
              <p>
                CivicPulse AI is a demonstration prototype using synthetic
                data. Predictions and recommendations are decision-support
                outputs, not official municipal decisions.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong>CivicPulse AI</strong>
            <p>
              Predict. Prioritize. Resolve. — A municipal grievance
              intelligence prototype by NEUTRALFORGE.
            </p>
          </div>

          <div className="footer-meta">
            <span>BUILD • PROTOTYPE</span>
            <span>SYNTHETIC DATA ONLY</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

