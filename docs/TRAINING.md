# Training the models

You train on your own Mac. The models are small and need no GPU.

## 1. Download the data

Mendeley blocks scripts, so download its files in a browser. Put them in `backend/ml/data/raw/` and rename them exactly as shown.

| Save as | Dataset and link | Used for |
| --- | --- | --- |
| `bangalabarta.zip` | [Bangalabarta](https://data.mendeley.com/datasets/jfkfbw3gzh/3): 2,772 Bangla SMS (smishing, promotional, normal) | Train and test |
| `bttc.csv` | [BTTC](https://data.mendeley.com/datasets/5wrm959d6f/1): 10,283 Bangla messages (spam, ham, promo) | Ham and promo: train and test. Spam is dropped |
| `english.zip` | [SMS Phishing Dataset](https://data.mendeley.com/datasets/f45bkkt8pr/1): 5,971 English SMS (ham, spam, smishing). Take `Dataset_5971.zip` | Ham and smishing: train and test. Spam is dropped |
| `phiusiil.zip` | [PhiUSIIL](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset): 235,795 links | Link model. The notebook downloads it if missing |
| `financial_scams.csv` | [Financial scams detection](https://data.mendeley.com/datasets/znsk27yk3h/2): 523 messages (310 scam, 213 ham), English and Bangla | **Final test only, never trained on** |
| `bangla_ham.csv` | [Labeled Bangla SMS Spam and Ham (2026)](https://data.mendeley.com/datasets/hhd43jbv9p/1): 3,999 SMS | **Final test only.** Ham is used. Spam is dropped, because spam is not the same as a scam |
| none | [OpenPhish feed](https://openphish.com/feed.txt) | Fresh test only. The notebook downloads it |

Licences, read from the dataset pages on 25 December 2026: Bangalabarta is **CC BY-NC-SA 4.0** (no commercial use, share alike). BTTC, the SMS Phishing Dataset, PhiUSIIL and the two final-test datasets are CC BY 4.0. OpenPhish has its own terms.

Optional but valuable: `backend/ml/data/team_messages.csv` (column `text`) and `team_links.csv` (column `url`) with real, legitimate Bangladeshi items. They measure false alarms. Git ignores both files.

## 2. Run the notebook

The saved notebook is the record of version 1.1.0. It trains into `backend/ml/data/raw/notebook_models` and never touches the live models. Releases are made with the pipeline below.

From the repository root:

```bash
backend/.venv/bin/jupyter lab backend/ml/SentinelAI_training.ipynb
```

Choose the **SentinelAI** kernel, then Run > Run All Cells. On another computer, set up first with the steps in `backend/README.md`.

Stop and check section 1: the printed text column, label column and samples must look right.

## Retrain and release from the command line

**The approved text model always stays unless you replace it on purpose.** Run from `backend/`, with a new version number each time.

Retrain the link and anomaly models and check them. This changes nothing:

```bash
.venv/bin/python -m ml.pipeline --version 1.3.0
```

Release them if every check passes, then restart the API. The text model and its similarity index are copied byte for byte:

```bash
.venv/bin/python -m ml.pipeline --version 1.3.0 --promote
```

`--keep-text` is now the default. Older commands that use it still work.

### Replace the text model

1. Train a candidate. It goes to `ml/candidates/1.3.0`, never to the live folder. Add `--with-reviews` to learn from cases an administrator marked as scam or genuine. User reports without a decision are never used. Without `--replace-text`, that flag reaches only the anomaly model.

```bash
.venv/bin/python -m ml.pipeline --version 1.3.0 --replace-text
```

2. Compare that exact candidate with the live models and release it if it holds.

```bash
.venv/bin/python -m ml.pipeline --version 1.3.0 --replace-text --promote
```

Step 2 trains nothing. It measures both models itself, on the financial scams dataset and the genuine Bangla SMS, and first checks the SHA-256 of both files. It never reads a saved report, so an old or edited report cannot release a model. On each dataset, recall may not fall and false alarms may not rise by more than 1 point. A failed check leaves the live models as they are. Both sets have already been read, so collect new messages first if you can. `--replace-text` cannot be combined with `--keep-text`.

To see the comparison without releasing anything:

```bash
.venv/bin/python -m ml.compare --old . --models ml/candidates/1.3.0 --out ml/reports/1.3.0
```

Every 1.x version uses the same message split, stored in `ml/data/message_split.csv`. A message that was once tested is never trained on.

## 3. Send the results

- **Trained on the same Mac:** save the notebook and tell Claude "training done". Models and `metrics.json` are in `backend/ml/data/raw/notebook_models/`.
- **Trained elsewhere:** copy that whole folder and the saved notebook back to the same places.
- **An error:** paste the last lines of the red message, or save the notebook and say which cell failed.

Do not edit files in `backend/models/`. The API refuses a model whose checksum does not match `manifest.json`. joblib files can run code when opened, so only accept them from teammates.

## What is trained

| Detector | Method | Learns from |
| --- | --- | --- |
| Text model | Character TF-IDF (2-5 letters) and logistic regression, calibrated | Messages |
| Link model | LightGBM on 16 features of the domain name plus the score of a letter-pattern model (1-5 letters, logistic regression), calibrated | PhiUSIIL |
| Similarity | Cosine similarity to up to 400 training scams | Messages |
| Anomaly | Isolation Forest on 10 numeric features | Legitimate messages |

## What changed in version 1.2.0

| Part | Change | Released? |
| --- | --- | --- |
| Link model | Reads letter patterns. On a free host such as `pages.dev` it judges the site's own name, not the platform | Yes |
| Rules | More free hosts and short links. Google Sites, Docs, Drive and Forms pages no longer count as official Google | Yes |
| Anomaly | Service codes such as `*121*299#` no longer look odd. An odd message goes to review only if it gives a way to respond | Yes |
| Text model | Trained on machine-transliterated Banglish, more written bank notices, 10 doubtful training labels left out | **No, kept 1.1.0** |

The rule was fixed before the final test: a part that gets worse on new data keeps its old model. The new text model raised false alarms on genuine Bangla SMS from 6.9% to 9.0%, and its only clear gain was on machine-made Banglish. It is saved in `backend/ml/candidate-text-1.2.0/` until real Banglish messages can settle it. The 1.1.0 models are saved in `backend/ml/baseline-1.1.0/`.

The code in `ml/train.py` holds the new text recipe. It only runs with `--replace-text`. The recipe behind the live text model is in commit `7b5f091`.

## Results, version 1.2.0 against 1.1.0

Each version ran as a whole system with its own code. "Any warning" counts high risk, suspicious and needs review.

| Test set | Scams / genuine | Recall 1.1.0 | Recall 1.2.0 | False alarms 1.1.0 | False alarms 1.2.0 |
| --- | --- | --- | --- | --- | --- |
| old test part | 72 / 930 | 97.2% | 97.2% | 4.4% | 3.8% |
| transliterated Banglish (machine-made) | 39 / 462 | 97.4% | 97.4% | 42.2% | 35.7% |
| financial scams dataset | 305 / 204 | 86.9% | 86.9% | 42.6% | 42.6% |
| genuine Bangla SMS | 0 / 1,868 | - | - | 6.9% | 7.2% |
| PhiUSIIL test domains | 2,000 / 2,000 | 32.7% | 43.8% | 2.4% | 2.0% |
| OpenPhish, 25 December, full list | 180 / 0 | 77.2% | 66.1% | - | - |
| OpenPhish, unseen-domain subset of that list | 43 / 0 | 41.9% | 55.8% | - | - |
| ordinary names on free hosts (made up) | 0 / 1,600 | - | - | 50.0% | 5.0% |

![Recall](graphs/recall.svg)

![False alarms](graphs/false_alarms.svg)

**Confusion matrices and other measures, version 1.2.0, any warning**

| Test set | Caught | Missed | False alarm | Correctly quiet | Accuracy | Precision | F1 (1.1.0) | F1 (1.2.0) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| old test part | 70 | 2 | 35 | 895 | 96.3% | 0.67 | 0.77 | 0.79 |
| transliterated Banglish (machine-made) | 38 | 1 | 165 | 297 | 66.9% | 0.19 | 0.28 | 0.31 |
| financial scams dataset | 265 | 40 | 87 | 117 | 75.0% | 0.75 | 0.81 | 0.81 |
| genuine Bangla SMS | 0 | 0 | 134 | 1734 | 92.8% | - | - | - |
| PhiUSIIL test domains | 876 | 1124 | 40 | 1960 | 70.9% | 0.96 | 0.48 | 0.60 |
| OpenPhish, 25 December, full list | 119 | 61 | 0 | 0 | 66.1% | - | - | - |
| OpenPhish, unseen-domain subset of that list | 24 | 19 | 0 | 0 | 55.8% | - | - | - |
| ordinary names on free hosts (made up) | 0 | 0 | 80 | 1520 | 95.0% | - | - | - |

**By language, version 1.2.0**

| Test set | Language | Messages | Recall | False alarms |
| --- | --- | --- | --- | --- |
| old test part | Bangla | 501 | 94.9% | 6.3% |
| old test part | English | 501 | 100.0% | 1.3% |
| transliterated Banglish (machine-made) | Banglish | 501 | 97.4% | 35.7% |
| financial scams dataset | Banglish | 2 | - | 50.0% |
| financial scams dataset | Bangla | 99 | 81.7% | 28.2% |
| financial scams dataset | English | 408 | 88.2% | 46.0% |
| genuine Bangla SMS | Bangla | 1868 | - | 7.2% |

How to read this:

- **Links improved.** On held-out domains recall rose from 33% to 44% with slightly fewer false alarms. More than half of phishing links are still missed by the address alone.
- **Recall on the full OpenPhish list fell from 77.2% (139 of 180) to 66.1% (119 of 180).** Version 1.1.0 called every site on `pages.dev`, `vercel.app`, `netlify.app` and `r2.dev` dangerous, ordinary ones too. That caught many links in this list and would have accused every honest site there. The last row of the table shows the cost: 50% false alarms before, 5% now.
- **Recall on the unseen-domain subset rose from 41.9% (18 of 43) to 55.8% (24 of 43).** This is a different result, not a second reading of the one above. The subset holds the links from the same list whose domain is in none of our link data. It is the fairer test of new domains, but 43 links is a small number. Quote each figure with its own count.
- **The new English and Bangla scam dataset is hard for both versions:** 87 of 204 genuine messages got a warning. Nearly all were yellow, 4 were red. This is the most honest picture of the text model on messages from a new source.
- **Banglish is not solved.** The Banglish row is Bangla test messages converted by a program, not messages people wrote. False alarms there are high.
- **Banglish written by people:** on 4,000 public comments (BnSentMix), 8.4% were marked suspicious or high risk (95% range 7.5% to 9.2%), 7 of them high risk, and another 5.8% went to a person. These are online comments, not SMS, and assumed to be genuine. They have no scam labels, so they do not show how many Banglish scams are caught. Repeat with `python -m ml.human_banglish`.
- Speed: 95% of 200 inputs finished within 12.8 ms (1.1.0: 17.4 ms), measured one after the other while the development Mac was busy with other work. Treat the two versions as equally fast.
- **Memory, whole application:** 260.9 MiB of the 512 MiB limit in GitHub Actions on 25 December 2026, read with `docker stats` right after four pages, the metrics call and 40 analyses. The container (Next.js, API and models, with SQLite) was started with `--memory 512m` and was not killed. Every CI run now also prints the peak.
- **Memory, detectors alone:** peak rose from 180 MB to 270 MB on the development Mac, because of the letter patterns. This is a different measurement and says nothing about the 512 MB limit by itself.
- **Not covered:** a long-running container, many users at once, and PostgreSQL in the same check. Watch the memory graph on Render after a deploy.

**How often the test data was read.** The 1,002-message test part had already been read twice for earlier versions. The other sets were opened once, after the code was frozen, with the full 1.2.0 candidate. Keeping the old text model was decided from that reading, so the table above is the second reading for the released mix. Nothing was tuned on it. The "ordinary names" set was added after that first reading, to explain the fall on the OpenPhish list. The numbers for the full candidate are in `backend/ml/reports/1.2.0-candidate/`. Messages that nearly copy one we already had were removed first (6 and 46).

### What the score means

The score orders messages by risk. It is not a verified probability.

![Score bands](graphs/score_bands.svg)

## Repeat the comparison

From `backend/`, with the data files in place:

```bash
git worktree add /tmp/sentinel-old 7b5f091
```

```bash
.venv/bin/python -m ml.compare --old /tmp/sentinel-old/backend --out ml/reports/1.2.0
```

```bash
.venv/bin/python -m ml.plots ml/reports/1.2.0/comparison.json ../docs/graphs
```

The comparison needs the two OpenPhish lists of 24 and 25 December 2026. The feed keeps no history, so they cannot be downloaded again; ask the team for the files.

## Results, version 1.1.0 (for reference)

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

- **PhiUSIIL leaks its label through formatting.** Every legitimate link is `https://www.<domain>` with no path. Three format flags alone reach about 99% F1, so a high score on the raw links proves nothing. We use the domain name only. In a development run this gave 32% recall at a 2.4% false-positive rate, far below the plan's 0.90 target. Rules and the threat feed cover part of the gap.
- **Bangalabarta holds 1,564 exact copies among its 2,772 rows.** We remove them before splitting. A score measured without that step is inflated.
- BTTC `spam` mixes betting adverts, sports posts and genuine PIN messages with scams, so it is dropped. That choice was made on the validation part.
- No public dataset has genuine bank or OTP notices, or Banglish. `ml/synthetic.py` adds 165 written examples for training only. They never appear in a test number.
- The test part has only 72 scams, so one message moves recall by 1.4 points.
- Near-duplicates are grouped by their first six words. Reworded copies can still sit on both sides of the split.
- The two Bangla datasets may overlap. Exact copies are removed after masking.
- Scam types come from keyword rules, not human labels.
- Banglish is covered only by a 12-message handwritten check. That is too few to claim an accuracy.
