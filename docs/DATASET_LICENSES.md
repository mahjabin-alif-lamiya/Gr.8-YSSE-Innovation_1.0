# SentinelAI — Dataset Licences & Attribution Audit

**Verification Date:** 25 December 2026  
**Scope:** All external datasets, threat feeds, and first-party synthetic/audit datasets referenced in [`README.md`](../README.md), [`docs/TRAINING.md`](TRAINING.md), [`backend/ml/`](../backend/ml), [`render.yaml`](../render.yaml), and [`backend/.env.example`](../backend/.env.example).

> **Verification Method:** Every external dataset licence in this document was verified directly against primary registry metadata and official source pages on **25 December 2026** (DataCite DOI REST API `api.datacite.org`, UCI Machine Learning Repository dataset page, HuggingFace Datasets API & dataset card `README.md`, and OpenPhish `terms.html`). No licence terms were assumed or inferred without primary-source confirmation.

---

## 1. Executive Licence Summary

| # | Dataset / Source | Role in SentinelAI | Verified Licence (SPDX / Terms) | Commercial Use? | Attribution Required? | ShareAlike? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Bangalabarta** (v3) | Train & test (`text_model`, `similarity`) | **CC BY-NC-SA 4.0** (`cc-by-nc-sa-4.0`) | **No (Non-Commercial Only)** | **Yes** | **Yes** |
| 2 | **BTTC** (v1) | Train & test (`text_model`, `similarity`, `anomaly`) | **CC BY 4.0** (`cc-by-4.0`) | Yes (with attribution) | **Yes** | No |
| 3 | **SMS Phishing Dataset** (v1) | Train & test (`text_model`, `similarity`) | **CC BY 4.0** (`cc-by-4.0`) | Yes (with attribution) | **Yes** | No |
| 4 | **PhiUSIIL Phishing URL** | Train & test (`link_model`, domain-only) | **CC BY 4.0** (`cc-by-4.0`) | Yes (with attribution) | **Yes** | No |
| 5 | **Financial Scams Detection** (v2) | Held-out final test only (never trained on) | **CC BY 4.0** (`cc-by-4.0`) | Yes (with attribution) | **Yes** | No |
| 6 | **Labeled Bangla SMS Spam & Ham (2026)** (v1) | Held-out final false-alarm test only (`ham` subset) | **CC BY 4.0** (`cc-by-4.0`) | Yes (with attribution) | **Yes** | No |
| 7 | **OpenPhish Community Feed** (`feed.txt`) | Live threat feed (`render.yaml`) & offline fresh-link test | **Proprietary — OpenPhish Terms of Use** (Personal / Academic / Independent Research only) | **No** | Notice / Terms compliance | No redistribution |
| 8 | **BnSentMix** | Offline human-Banglish false-alarm test (`ml/human_banglish.py`) | **MIT License** (`mit`) | Yes (retain notice) | Retain copyright & licence notice | No |
| 9 | **First-Party Synthetic & Audit Data** | Training augmentation (`synthetic.py`) & dev checks | First-party project code/data (Group 8) | Project-owned | N/A | N/A |

---

## 2. Primary Compliance Findings & Risk Assessment

1. **Academic Competition & Demo Status (Compliant):**  
   For the YSSE Innovation 1.0 competition and student demonstration (`README.md`: *"No institution uses SentinelAI yet"*), all eight external sources are used within academic / non-commercial evaluation bounds, provided proper attribution is preserved in documentation.
2. **Commercial Deployment Blocker #1 — Bangalabarta (`CC BY-NC-SA 4.0`):**  
   `Bangalabarta` is licensed under **CC BY-NC-SA 4.0** (NonCommercial-ShareAlike), verified via DataCite DOI `10.17632/jfkfbw3gzh.3`. Because `text.joblib` and `similarity.joblib` are trained on Bangalabarta—and [`backend/ml/data/label_review.csv`](../backend/ml/data/label_review.csv) contains masked derivative samples from Bangalabarta—**SentinelAI cannot be deployed commercially (for example, sold to or operated for a commercial bank or mobile financial service)** without either obtaining written commercial permission from the Bangalabarta creators or retraining `text.joblib` and `similarity.joblib` without Bangalabarta and removing Bangalabarta-derived rows from `label_review.csv`.
3. **Commercial & Institutional Operations Blocker #2 — OpenPhish Community Feed (`feed.txt`):**  
   OpenPhish's official Terms of Use (`https://openphish.com/terms.html`) restrict the free Community Feed (`https://openphish.com/feed.txt`) strictly to **personal, academic, or independent research that does not support an organization's business operations**, and explicitly prohibit use for *"security operations, threat intelligence, detection, enrichment, product development, automation, customer protection, or other business functions of any organization you are affiliated with"* as well as redistribution to third parties.  
   - In local defaults ([`backend/.env.example`](../backend/.env.example)), `FEED_URL=` is left blank (compliant).  
   - In [`render.yaml`](../render.yaml), `FEED_URL` is set to `https://openphish.com/feed.txt`. While acceptable during academic demo evaluation, **any institutional pilot, production organization use, or commercial service must remove `https://openphish.com/feed.txt` or license a commercial OpenPhish feed**.
4. **Raw Dataset Redistribution Audit:**  
   [`.gitignore`](../.gitignore) excludes `backend/ml/data/raw/`, `backend/ml/candidates/`, and `backend/ml/data/team_*.csv`. Verified workspace files confirm **no raw third-party dataset archives or CSVs are committed to the repository**. Committed files under [`backend/ml/data/`](../backend/ml/data) consist of:
   - `handwritten_check.csv` (4,252 bytes — team-authored evaluation checks)
   - `message_split.csv` (243,452 bytes — 16-character hex SHA-256 hashes mapped to `train`/`calib`/`val`/`test`, containing no message text)
   - `label_review.csv` (5,240 bytes — masked label-review excerpts, including rows attributed to `bangalabarta`, `bttc`, and `english`)

---

## 3. Detailed Verified Licence Records (Per Dataset)

### 3.1 Bangalabarta : A Spam / Smishing SMS Dataset Bangla (v3)
- **Creators:** Md Farhan Shahriyar; Gazi Tanbhir (2026)
- **Publisher / Repository:** Mendeley Data
- **Source URL:** https://data.mendeley.com/datasets/jfkfbw3gzh/3
- **Verified DOI:** `10.17632/jfkfbw3gzh.3` ([https://doi.org/10.17632/jfkfbw3gzh.3](https://doi.org/10.17632/jfkfbw3gzh.3))
- **Verified Licence:** **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (`CC BY-NC-SA 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode
- **Primary Source Checked:** DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/jfkfbw3gzh.3`) on 25 Dec 2026 (`rightsIdentifier: cc-by-nc-sa-4.0`).
- **Usage in SentinelAI:** 2,772 Bangla SMS (`smishing`, `promotional`, `normal`) deduplicated and split via `ml/train.py` for training and evaluation of the text classifier and similarity index; 42 masked label-audit rows referenced in `backend/ml/data/label_review.csv`.
- **Obligations & Restrictions:** Attribution required; **Non-Commercial only**; derivative adaptations (such as `label_review.csv` excerpts) must carry the same `CC BY-NC-SA 4.0` licence.

### 3.2 BTTC - A Bangla Tri-class Text Corpus for Spam, Ham, and Promotional Messages (v1)
- **Creators:** Labib Tahmid; Istiak Abedin; Kawsar Ahmed; Zinedin Hassan Chowdhury; Babe Sultana (2026)
- **Publisher / Repository:** Mendeley Data
- **Source URL:** https://data.mendeley.com/datasets/5wrm959d6f/1
- **Verified DOI:** `10.17632/5wrm959d6f.1` ([https://doi.org/10.17632/5wrm959d6f.1](https://doi.org/10.17632/5wrm959d6f.1))
- **Verified Licence:** **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by/4.0/legalcode
- **Primary Source Checked:** DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/5wrm959d6f.1`) on 25 Dec 2026 (`rightsIdentifier: cc-by-4.0`).
- **Usage in SentinelAI:** 10,283 Bangla messages; `ham` and `promo` rows used in training and evaluation (`spam` dropped per `ml/train.py`).
- **Obligations & Restrictions:** Attribution required; indicate if changes were made; commercial use permitted under CC BY 4.0.

### 3.3 SMS PHISHING DATASET FOR MACHINE LEARNING AND PATTERN RECOGNITION (v1)
- **Creator:** Sandhya Mishra (2022)
- **Publisher / Repository:** Mendeley
- **Source URL:** https://data.mendeley.com/datasets/f45bkkt8pr/1
- **Verified DOI:** `10.17632/f45bkkt8pr.1` ([https://doi.org/10.17632/f45bkkt8pr.1](https://doi.org/10.17632/f45bkkt8pr.1))
- **Verified Licence:** **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by/4.0/legalcode
- **Primary Source Checked:** DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/f45bkkt8pr.1`) on 25 Dec 2026 (`rightsIdentifier: cc-by-4.0`).
- **Usage in SentinelAI:** `Dataset_5971.zip` (5,971 English SMS); `ham` and `smishing` rows used in training and evaluation (`spam` dropped per `ml/train.py`).
- **Obligations & Restrictions:** Attribution required; indicate if changes were made; commercial use permitted under CC BY 4.0.

### 3.4 PhiUSIIL Phishing URL Dataset
- **Creators:** Arvind Prasad; Shalini Chandra (2023/2024)
- **Repositories:** UCI Machine Learning Repository (Dataset ID `967`) and Mendeley Data
- **Source URLs:**
  - UCI Page: https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset
  - Mendeley Data DOI: `10.17632/shwpxscxy2.1` ([https://doi.org/10.17632/shwpxscxy2.1](https://doi.org/10.17632/shwpxscxy2.1))
  - Companion Paper (*Computers & Security*, 2024): `10.1016/j.cose.2023.103545`
- **Verified Licence:** **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by/4.0/legalcode
- **Primary Sources Checked:** UCI Dataset 967 page (`Creative Commons Attribution 4.0 International`) and DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/shwpxscxy2.1`, `rightsIdentifier: cc-by-4.0`) on 25 Dec 2026.
- **Usage in SentinelAI:** 235,795 URLs; only registered domain names are extracted to train and evaluate `link.joblib` (preventing raw URL formatting leakage documented in `docs/TRAINING.md`).
- **Obligations & Restrictions:** Attribution required; indicate if changes were made; commercial use permitted under CC BY 4.0.

### 3.5 Financial scams detection dataset (v2)
- **Creators:** Al Rafi Ahmed; Gazi Faizul Islam (2025)
- **Publisher / Repository:** Mendeley Data
- **Source URL:** https://data.mendeley.com/datasets/znsk27yk3h/2
- **Verified DOI:** `10.17632/znsk27yk3h.2` ([https://doi.org/10.17632/znsk27yk3h.2](https://doi.org/10.17632/znsk27yk3h.2))
- **Verified Licence:** **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by/4.0/legalcode
- **Primary Source Checked:** DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/znsk27yk3h.2`) on 25 Dec 2026 (`rightsIdentifier: cc-by-4.0`).
- **Usage in SentinelAI:** 523 English & Bangla messages (310 scam, 213 ham) verified by SHA-256 (`SEALED` in `ml/compare.py`) strictly as an unseen evaluation benchmark; never trained on.
- **Obligations & Restrictions:** Attribution required; commercial use permitted under CC BY 4.0. *(Matches `docs/TRAINING.md` statement: "The two final-test datasets are CC BY 4.0".)*

### 3.6 Labeled Bangla SMS Spam and Ham Dataset for Text Classification and Machine Learning Research (2026) (v1)
- **Creators:** Humayet Islam; Mahazabin Rahman; Ali Hossain; Md. Rasedul Islam; Md. Ali Hossain; Sheak Rashed Haider Noori (2026)
- **Publisher / Repository:** Mendeley Data
- **Source URL:** https://data.mendeley.com/datasets/hhd43jbv9p/1
- **Verified DOI:** `10.17632/hhd43jbv9p.1` ([https://doi.org/10.17632/hhd43jbv9p.1](https://doi.org/10.17632/hhd43jbv9p.1))
- **Verified Licence:** **Creative Commons Attribution 4.0 International (`CC BY 4.0`)**
- **Licence Legal Code:** https://creativecommons.org/licenses/by/4.0/legalcode
- **Primary Source Checked:** DataCite DOI Metadata API (`https://api.datacite.org/dois/10.17632/hhd43jbv9p.1`) on 25 Dec 2026 (`rightsIdentifier: cc-by-4.0`).
- **Usage in SentinelAI:** 3,999 Bangla SMS verified by SHA-256 (`SEALED` in `ml/compare.py`); `ham` subset used strictly for held-out false-alarm evaluation (`spam` dropped); never trained on.
- **Obligations & Restrictions:** Attribution required; commercial use permitted under CC BY 4.0. *(Matches `docs/TRAINING.md` statement: "The two final-test datasets are CC BY 4.0".)*

### 3.7 OpenPhish Community Feed (`feed.txt`)
- **Provider:** OpenPhish
- **Feed URL:** https://openphish.com/feed.txt
- **Terms URL:** https://openphish.com/terms.html
- **Verified Licence / Terms:** **Proprietary — OpenPhish Academic / Personal Use Terms of Use**
- **Primary Source Checked:** `https://openphish.com/terms.html` on 25 Dec 2026.
- **Exact Restrictions Observed in `terms.html`:**
  - *"The Services are provided solely for your personal use. You may use the Services and the information obtained through them for academic, independent, or personal research, provided that such research does not support your organization's business operations."*
  - *"You agree not to use any part of the Services for any commercial purposes, including, but not limited to, security operations, threat intelligence, detection, enrichment, product development, automation, customer protection, or other business functions of any organization you are affiliated with without the prior written consent of OpenPhish."*
  - Prohibits selling, licensing, transferring, distributing, displaying, disclosing, or making feed data available to any third party.
- **Usage in SentinelAI:**
  1. Offline fresh-phishing evaluation lists collected on 24–25 December 2026 (not stored in Git).
  2. Live runtime threat feed configured via `FEED_URL: https://openphish.com/feed.txt` in [`render.yaml`](../render.yaml) (blank in [`backend/.env.example`](../backend/.env.example)).
- **Obligations & Restrictions:** Acceptable solely for the non-commercial academic/competition prototype; **must be turned off (`FEED_URL=` empty) or upgraded to a paid commercial OpenPhish feed prior to institutional/organizational or commercial deployment**.

### 3.8 BnSentMix: A Diverse Bengali-English Code-Mixed Dataset for Sentiment Analysis
- **Creators:** Sadia Alam; Md Farhan Ishmam; Navid Hasin Alvee; Md Shahnewaz Siddique; Md Azam Hossain; Abu Raihan Mostofa Kamal (2025, ACL LoResLM Workshop, pp. 68–77)
- **Source URLs:**
  - HuggingFace Dataset: https://huggingface.co/datasets/aplycaebous/BnSentMix
  - GitHub Code Repository: https://github.com/Nishita2000/BnSentMix
  - ACL Anthology Paper: https://aclanthology.org/2025.loreslm-1.4/
- **Verified Licence:** **MIT License (`mit`)**
- **Primary Sources Checked:** HuggingFace Datasets API (`https://huggingface.co/api/datasets/aplycaebous/BnSentMix`) and dataset card `README.md` (`license: mit`) on 25 Dec 2026.
- **Usage in SentinelAI:** Referenced in [`backend/ml/human_banglish.py`](../backend/ml/human_banglish.py) to sample 4,000 human-written Banglish comments offline for false-alarm measurement; never trained on and not stored in Git.
- **Obligations & Restrictions:** Retain MIT copyright and permission notice if redistributed; commercial and non-commercial use permitted.

### 3.9 First-Party Project-Authored Data
- [`backend/ml/synthetic.py`](../backend/ml/synthetic.py): 165 project-authored synthetic bank, wallet, OTP, and Banglish templates used for training augmentation only (excluded from reported evaluation metrics).
- [`backend/ml/data/handwritten_check.csv`](../backend/ml/data/handwritten_check.csv): 40 project-authored development test messages (Bangla, English, Banglish).
- [`backend/ml/data/message_split.csv`](../backend/ml/data/message_split.csv): Reproducible SHA-256 key-prefix split table (no raw text).

---

## 4. Attribution Notice (For Documentation & Competition Submission)

> SentinelAI incorporates models trained and evaluated with the following publicly available datasets:
> - **Bangalabarta** (Shahriyar & Tanbhir, 2026), Mendeley Data, DOI: `10.17632/jfkfbw3gzh.3`, licensed under **CC BY-NC-SA 4.0** (non-commercial research/academic use only).
> - **BTTC** (Tahmid et al., 2026), Mendeley Data, DOI: `10.17632/5wrm959d6f.1`, licensed under **CC BY 4.0**.
> - **SMS Phishing Dataset** (Mishra, 2022), Mendeley Data, DOI: `10.17632/f45bkkt8pr.1`, licensed under **CC BY 4.0**.
> - **PhiUSIIL Phishing URL Dataset** (Prasad & Chandra, 2023/2024), UCI ML Repository (ID 967) / Mendeley Data DOI: `10.17632/shwpxscxy2.1`, licensed under **CC BY 4.0**.
> - **Financial Scams Detection Dataset** (Ahmed & Islam, 2025), Mendeley Data, DOI: `10.17632/znsk27yk3h.2`, licensed under **CC BY 4.0**.
> - **Labeled Bangla SMS Spam and Ham Dataset (2026)** (Islam et al., 2026), Mendeley Data, DOI: `10.17632/hhd43jbv9p.1`, licensed under **CC BY 4.0**.
> - **BnSentMix** (Alam et al., 2025), ACL LoResLM / HuggingFace `aplycaebous/BnSentMix`, licensed under **MIT License**.
> - **OpenPhish Community Feed** (`https://openphish.com/feed.txt`), used strictly for non-commercial academic evaluation under OpenPhish Terms of Use (`https://openphish.com/terms.html`).
