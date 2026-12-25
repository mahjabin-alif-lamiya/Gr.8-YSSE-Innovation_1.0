
<div align="center">

# 🛡️ SentinelAI

### Check Before You Click.

**Intelligent Digital Threat Detection, Phishing Detection & Fraud Risk Analysis Platform**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Visit_SentinelAI-0F766E?style=for-the-badge)](https://sentinelai-bd.onrender.com/)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

**YSSE Innovation 1.0 · Team 08 · Problem 06 — Cybersecurity**

[Live Website](https://sentinelai-bd.onrender.com/) • [Features](#core-features) • [Architecture](#system-architecture) • [Team](#development-team)

</div>

---

## About the Project

SentinelAI is an intelligent cybersecurity platform designed to help individuals, financial helpdesks and fraud management teams identify, understand and respond to digital threats.

The platform analyzes suspicious messages and URLs using machine learning, rule-based detection, similarity analysis and threat intelligence.

Instead of simply displaying a warning, SentinelAI explains the detected risks and provides practical safety guidance.

Our goal is to protect people before they become victims of digital fraud.

## Live Website

**Visit:** [https://sentinelai-bd.onrender.com/](https://sentinelai-bd.onrender.com/)

The existing team deployment is hosted on Render. The service may take a moment to start due to free-tier hosting limitations.

## Core Features

| Feature | Description |
|---|---|
| Scam Detection | Analyze suspicious messages in Bangla, English and Banglish |
| URL Analysis | Assess suspicious links without automatically visiting them |
| Explainable Risk Analysis | Display risk scores, detection reasons and safety advice |
| Related Threat Detection | Identify similarities with previously known threats |
| Attack Lab | Evaluate detection robustness using controlled test inputs |
| Threat Reporting | Allow users to report suspicious content |
| Admin Dashboard | Monitor threats, review reports and manage campaigns |
| Private History | Save and manage previous checks through personal accounts |
| Multilingual Interface | Bangla and English language support |
| Safety Guide | Practical guidance for preventing digital fraud |
| AI Safety Assistant | Optional consent-based Gemini safety guidance for adults |
| PWA Support | Installable web application with Android sharing support |

## System-Level Innovation

SentinelAI combines multiple detection methods with explainable risk analysis and human review.

Its main contributions include:

- Hybrid machine learning and rule-based detection.
- Explainable risk scoring instead of unexplained warnings.
- Human-in-the-loop threat review.
- Related threat identification and campaign monitoring.
- Bangladesh-focused multilingual accessibility.
- Dedicated robustness evaluation through Attack Lab.
- Privacy-conscious threat analysis.

The project uses established algorithms within a custom detection and review pipeline.

## System Architecture

```mermaid
flowchart TD
    A[User Input] --> B[Next.js Frontend]
    B --> C[Secure API Proxy]
    C --> D[FastAPI Backend]
    D --> E[Input Processing]
    E --> F[Text Classification]
    E --> G[URL Classification]
    E --> H[Similarity Detection]
    E --> I[Anomaly Detection]
    E --> J[Rules and Threat Intelligence]
    F --> K[Risk Fusion]
    G --> K
    H --> K
    I --> K
    J --> K
    K --> L[Risk Score and Explanation]
    L --> M[Safety Advice]
    L --> N[User Reporting]
    N --> O[Admin Review]
    O --> P[Related Threat Monitoring]
    D --> Q[(PostgreSQL / SQLite)]
```

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| UI Components | shadcn/ui, Lucide, next-themes |
| Visualization | Recharts |
| Validation | Zod |
| Backend | Python, FastAPI |
| Machine Learning | Scikit-learn, LightGBM |
| Database | PostgreSQL, SQLite |
| ORM | SQLAlchemy |
| AI Assistant | Google Gemini API |
| Containerization | Docker |
| CI/CD | GitHub Actions |
| Deployment | Render |

## Machine Learning and Detection

| Method | Purpose |
|---|---|
| TF-IDF | Text feature extraction |
| Logistic Regression | Message classification |
| LightGBM | URL classification |
| Similarity Analysis | Related threat identification |
| Isolation Forest | Anomaly detection |
| Rule-Based Detection | Known suspicious pattern identification |
| OpenPhish | Threat intelligence |
| Risk Fusion | Combined risk assessment |

The core detection engine works independently of Google Gemini.

Gemini is used only for optional conversational safety guidance and does not determine the final scam verdict.

## Experimental Results

Recorded evaluation on 1,002 messages:

| Detection Method | Precision | Recall | F1-score | FPR |
|---|---:|---:|---:|---:|
| Rule-Based Only | 66.7% | 5.6% | 10.3% | 0.2% |
| Text Model Only | 75.0% | 95.8% | 84.2% | 2.5% |
| Full System — Any Warning | 66.7% | 97.2% | 79.1% | 3.8% |
| Full System — High Risk | 87.1% | 75.0% | 80.6% | 0.9% |

The full system generated warnings for 70 out of 72 scam messages in the recorded evaluation.

These results describe the recorded test set and do not guarantee equivalent real-world performance. The risk score is not a calibrated probability.

## Datasets

| Dataset | Usage | License |
|---|---|---|
| Bangalabarta | Training | CC BY-NC-SA 4.0 |
| BTTC | Training | CC BY 4.0 |
| SMS Phishing Dataset | Training | CC BY 4.0 |
| PhiUSIIL | Training | CC BY 4.0 |
| Financial Scams Detection | Evaluation | CC BY 4.0 |
| Labeled Bangla SMS Spam and Ham | Evaluation | CC BY 4.0 |
| BnSentMix | Evaluation | MIT |
| OpenPhish | Threat Intelligence | Provider Terms |
| Synthetic Data | Training | Project-generated |

The project includes 165 synthetic training examples. These examples were not used in the reported tests.

Dataset licensing restrictions must be reviewed before redistribution or commercial use.

## Security and Privacy

- Separate user and administrator authentication.
- Password hashing and secure session cookies.
- Backend access control.
- Request validation and rate limiting.
- Sensitive information masking before storage.
- Owner-restricted private analysis history.
- Thirty-day data retention.
- No automatic navigation to submitted URLs.
- Explicit consent for external AI assistance.

## Getting Started

### Prerequisites

- Node.js 24
- Python 3.14
- Git
- PostgreSQL or SQLite

### Clone the Repository

```bash
git clone https://github.com/mahjabin-alif-lamiya/Gr.8-YSSE-Innovation_1.0.git
cd Gr.8-YSSE-Innovation_1.0
```

### Frontend Setup

```bash
npm ci
```

For Windows CMD:

```cmd
copy .env.example .env.local
```

For Linux or macOS:

```bash
cp .env.example .env.local
```

### Backend Setup

Windows CMD:

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env
```

Linux or macOS:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Configure the environment variables using the provided example files.

Use the same securely generated value for `PROXY_KEY` in the backend and `BACKEND_PROXY_KEY` in the frontend.

Start the backend from the backend directory:

```bash
uvicorn app.main:app --port 8000
```

Start the frontend in a separate terminal from the repository root:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The repository includes trained model artifacts, so retraining is not required for the existing implementation.

## Application Pages

| Route | Purpose |
|---|---|
| `/` | Homepage |
| `/analyze` | Scam and URL analysis |
| `/attack-lab` | Robustness evaluation |
| `/performance` | Experimental results |
| `/admin` | Authorized threat monitoring |
| `/login` | User authentication |
| `/register` | Account registration |
| `/history` | Personal dashboard and history |
| `/safety-guide` | Digital safety education |
| `/help-support` | User assistance |
| `/privacy` | Privacy information |

## Documentation

- [Backend Documentation](backend/README.md)
- [API Contract](docs/API_CONTRACT.md)
- [Backend Architecture](docs/BACKEND.md)
- [Training and Evaluation](docs/TRAINING.md)
- [Demonstration Guide](docs/DEMO.md)

## Development Team

**Team 08 — YSSE Innovation 1.0**

| Team Member | Contribution |
|---|---|
| **Mahjabin Alif Lamiya** | Project planning, frontend development, UI/UX design, system integration, coordination and verification |
| **Reazul Akter Zishan** | Machine learning, backend development, risk engine, admin functionality and deployment |
| **Md. Moniruzzaman Manik** | Quality assurance, security testing, dataset license review and technical verification |
| **Anupom Dutta** | Team member |
| **Sheikh Nazifa Tabassum Elma** | Team member |

### Repository Credits

This project was collaboratively developed by Team 08 for YSSE Innovation 1.0.

Original team repositories:

- [Reazul Akter Zishan](https://github.com/reazulzishan/Gr.8-YSSE-Innovation_1.0)
- [Md. Moniruzzaman Manik](https://github.com/engr-monir-m7/Gr.8-YSSE-Innovation_1.0)

This repository is maintained by [Mahjabin Alif Lamiya](https://github.com/mahjabin-alif-lamiya).

All original team contributions are acknowledged.

## Deployment

The existing team deployment uses Docker, Render, PostgreSQL and GitHub Actions.

**Live application:** https://sentinelai-bd.onrender.com/

Deployment credentials, repository secrets and infrastructure configuration must be configured separately for independent deployments.

## Limitations

- Limited representative Bangladeshi banking SMS data.
- False positives on some legitimate messages.
- Challenges with previously unseen threats and Banglish content.
- Limited visibility into shortened URL destinations.
- Dataset licensing restrictions.
- Free-tier hosting and database limitations.
- No confirmed institutional adoption yet.

## Future Improvements

- Expand representative multilingual datasets.
- Improve precision and reduce false alarms.
- Evaluate the platform with authorized financial helpdesks.
- Improve threat intelligence coverage.
- Introduce reliable production hosting and database backups.
- Conduct additional security and scalability testing.

## Disclosure

Claude Code assisted with project planning, implementation, testing and documentation.

Google Gemini powers the optional conversational safety assistant.

Dataset licenses and provider terms remain applicable. In particular, Bangalabarta carries non-commercial and share-alike restrictions.

---

<div align="center">

### Detect. Explain. Review. Protect.

**Check Before You Click.**

Developed by Team 08 | YSSE Innovation 1.0

[Visit SentinelAI](https://sentinelai-bd.onrender.com/)

</div>
