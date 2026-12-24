# Training the models

You train on your own Mac. The models are small and need no GPU.

## 1. Download the data

Mendeley blocks scripts, so download its three files in a browser. Put them in `backend/ml/data/raw/` and rename them exactly as shown.

| Save as | Dataset and link | Used for |
| --- | --- | --- |
| `bangalabarta.zip` | [Bangalabarta](https://data.mendeley.com/datasets/jfkfbw3gzh/3): 2,772 Bangla SMS (smishing, promotional, normal) | Train and test |
| `bttc.csv` | [BTTC](https://data.mendeley.com/datasets/5wrm959d6f/1): 10,283 Bangla messages (spam, ham, promo) | Ham and promo: train and test. Spam is dropped |
| `english.zip` | [SMS Phishing Dataset](https://data.mendeley.com/datasets/f45bkkt8pr/1): 5,971 English SMS (ham, spam, smishing). Take `Dataset_5971.zip` | Ham and smishing: train and test. Spam is dropped |
| `phiusiil.zip` | [PhiUSIIL](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset): 235,795 links | Link model. The notebook downloads it if missing |
| none | [OpenPhish feed](https://openphish.com/feed.txt) | Fresh test only. The notebook downloads it |

Check the licence on each dataset page and list it in the submission.

Optional but valuable: `backend/ml/data/team_messages.csv` (column `text`) and `team_links.csv` (column `url`) with real, legitimate Bangladeshi items. They measure false alarms. Git ignores both files.

## 2. Run the notebook

From the repository root:

```bash
backend/.venv/bin/jupyter lab backend/ml/SentinelAI_training.ipynb
```

Choose the **SentinelAI** kernel, then Run > Run All Cells. On another computer, set up first with the steps in `backend/README.md`.

Stop and check section 1: the printed text column, label column and samples must look right.

## Retrain and release from the command line

The pipeline trains, checks the new models on the validation part and releases them only if every check passes. Run from `backend/`:

```bash
.venv/bin/python -m ml.pipeline --version 1.2.0 --with-reviews
```

Add `--promote` to replace the live models, then restart the API. `--with-reviews` also learns from cases an administrator marked as scam or genuine. User reports without a decision are never used.

## 3. Send the results

- **Trained on the same Mac:** save the notebook and tell Claude "training done". Models and `metrics.json` are already in `backend/models/`.
- **Trained elsewhere:** copy the whole `backend/models/` folder and the saved notebook back to the same places.
- **An error:** paste the last lines of the red message, or save the notebook and say which cell failed.

Do not edit files in `backend/models/`. The API refuses a model whose checksum does not match `manifest.json`. joblib files can run code when opened, so only accept them from teammates.

## What is trained

| Detector | Method | Learns from |
| --- | --- | --- |
| Text model | Character TF-IDF (2-5 letters) and logistic regression, calibrated | Messages |
| Link model | LightGBM on 16 features of the registered domain, calibrated | PhiUSIIL |
| Similarity | Cosine similarity to up to 400 training scams | Messages |
| Anomaly | Isolation Forest on 10 numeric features | Legitimate messages |

## Results, version 1.1.0

Test part: 1,002 messages (72 scams, 930 legitimate) and 17,539 domains. Full numbers are in `backend/models/metrics.json`.

| System | Precision | Recall | F1 | False-positive rate |
| --- | --- | --- | --- | --- |
| Rules only | 0.67 | 0.06 | 0.10 | 0.2% |
| Text model only | 0.75 | 0.96 | 0.84 | 2.5% |
| Full system, any warning | 0.63 | 0.97 | 0.77 | 4.4% |
| Full system, high risk only | 0.89 | 0.75 | 0.81 | 0.8% |
| Link model only (domains) | 0.82 | 0.32 | 0.46 | 2.4% |

- **The test part was read twice.** Version 1.0.0 gave 9.0% false alarms for the full system. The causes, mainly short links in telecom offers, were found and fixed on the validation part, then 1.1.0 was run.
- Phishing links collected on 24 December 2026 (OpenPhish, 58 unseen domains): 38% caught by the address alone.
- Scam type hidden from training: prize 97% of 97, account block 100% of 28. Rules alone: 16% and 39%.
- Attacker edits to 72 scams: recall fell by at most 1.4 points.
- Handwritten check (40 messages, seen during development): 18 of 20 scams warned, 6 of 20 legitimate messages wrongly warned.
- Speed: 95% of requests under 5 ms on the development Mac.

**Weakest points:** genuine Bangla bank notices are still often sent to review, and Bangalabarta's own legitimate messages have a 10% false-alarm rate (7 of 68). Real bank and wallet SMS from the team would help most.

## Known limits

- **PhiUSIIL leaks its label through formatting.** Every legitimate link is `https://www.<domain>` with no path. Three format flags alone reach about 99% F1, so a high score on the raw links proves nothing. We use the registered domain only. In a development run this gave 32% recall at a 2.4% false-positive rate, far below the plan's 0.90 target. Rules and the threat feed cover part of the gap.
- **Bangalabarta holds 1,564 exact copies among its 2,772 rows.** We remove them before splitting. A score measured without that step is inflated.
- BTTC `spam` mixes betting adverts, sports posts and genuine PIN messages with scams, so it is dropped. That choice was made on the validation part.
- No public dataset has genuine bank or OTP notices, or Banglish. `ml/synthetic.py` adds 165 written examples for training only. They never appear in a test number.
- The test part has only 72 scams, so one message moves recall by 1.4 points.
- Near-duplicates are grouped by their first six words. Reworded copies can still sit on both sides of the split.
- The two Bangla datasets may overlap. Exact copies are removed after masking.
- Scam types come from keyword rules, not human labels.
- Banglish is covered only by a 12-message handwritten check. That is too few to claim an accuracy.
