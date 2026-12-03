# BrandGuard AI Studio

BrandGuard is a React and FastAPI workspace for drafting social posts, generating captions from images, estimating engagement, and reviewing flagged comments.

## Live demo

[Open BrandGuard on GitHub Pages](https://its-dhruv-here.github.io/Brandgaurd-AI/). The demo runs image captioning, draft feedback, and comment moderation on your device. The first use of each AI feature downloads its model. Saved posts and review decisions stay in your browser. Estimated likes require a trained model in the local Python setup below.

## Run locally

Use Python 3.11 or 3.12 and Node.js 22. Start the backend and frontend in separate terminals from the project root.

### Backend

#### macOS and Linux

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

#### Windows PowerShell

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The API docs are at [localhost:8000/docs](http://127.0.0.1:8000/docs).

### Frontend

```sh
cd frontend
npm ci
npm run dev
```

Open [BrandGuard AI Studio](http://127.0.0.1:5173). Vite forwards API requests to port 8000. Run `npm run build` to create a production build in `frontend/dist`.

### Classroom demo

1. In **Draft**, select **Browse sample photos**, pick **Travel** for this walkthrough, then select **Generate caption**. Explain that BLIP describes what it sees in the photo and the app turns that description into **Hook-first**, **Story**, and **Question** options. Pick one, edit it, and save the post.
2. In **Posts**, load the **Friendly** sample and select **Check comment**. Repeat with the **Insult** sample. Show which comment gets flagged.
3. In **Review**, show the highest classifier score, then approve or reject the flagged comment. The classifier sends suspicious comments for review, and a person makes the final decision.

The **Demo guide** in the app includes the same walkthrough. The sample gallery is bundled with the frontend, so it works without fetching photos from Unsplash at runtime.

#### Sample photo credits

| Niche | Photographer |
| --- | --- |
| Travel | [Mick Haupt](https://unsplash.com/photos/3r8uTGcUrQg) |
| Food | [Thomas Wavid Johns](https://unsplash.com/photos/KIIhnE4GIa0) |
| Fashion | [Orkhan Sweden](https://unsplash.com/photos/V-h9V6V6kMI) |
| Fitness | [Jeshan Simpson](https://unsplash.com/photos/tJ670_GPBIM) |
| Technology | [Daniil Komov](https://unsplash.com/photos/41cG8-U74lc) |
| Beauty | [Ela De Pure](https://unsplash.com/photos/0nH1XIq5rqw) |
| Pets | [Marcelo Irigoyen](https://unsplash.com/photos/B1fvrwQg2z0) |
| Home decor | [Jon Stebbe](https://unsplash.com/photos/paydk0JcIOQ) |
| Education | [Kelly Sikkema](https://unsplash.com/photos/hBdaqrr5Z3k) |
| Automotive | [Naomi August](https://unsplash.com/photos/_MoCPTN6IW4) |
| Outdoors | [Yasin Onus](https://unsplash.com/photos/m99bHKG-jcE) |
| Products | [John Forson](https://unsplash.com/photos/cmQ13SkCZmc) |

### What to expect

- BLIP downloads about 944 MiB of model weights the first time you generate a caption on a fresh setup. On later starts the backend loads the cached model in the background while the app is available. It remembers recent image descriptions for the life of the backend process, so changing the tone for a photo can skip image analysis.
- The local caption writer uses BLIP's description to make three social captions in the selected tone. If `GROQ_API_KEY` is set, Groq can write the alternatives with a separate network request. The app falls back to the local writer if the request fails.
- The moderation model downloads on first use. Its weights are about 438 MB, so the first comment check can take several minutes. [Model files](https://huggingface.co/unitary/toxic-bert/tree/main)
- **Draft feedback** uses BLIP’s photo description to point out details in your caption and suggest a question for the subject. It also checks the caption's length, hashtags, punctuation, and call to action. To enable estimated likes in the same panel, train a Random Forest model with the Instagram dataset instructions below.
- Reloading the page clears the unsaved draft, including its photo and caption settings. Photos are sent to the backend for caption generation or draft feedback.
- The backend stores captions and comments in memory for the demo. They reset when the backend restarts.

---

## Train your own models

This is what makes your resume claims true — right now the toxicity classifier uses someone else's pretrained model. Here's how to make it yours.

### Dataset 1: Jigsaw Toxic Comment Classification (for toxicity classifier)
1. Go to https://www.kaggle.com/competitions/jigsaw-toxic-comment-classification-challenge/data
2. Click "Download All" (you may need to accept competition rules first — just scroll down and click accept, it's free)
3. Extract the zip, find `train.csv`
4. Put it here: `backend/train/data/jigsaw_train.csv` (create the `data` folder if it doesn't exist)

### Dataset 2: Flickr8k (for caption generator fine-tuning — optional, stretch goal)
1. https://www.kaggle.com/datasets/adityajn105/flickr8k
2. Download, extract into `backend/train/data/flickr8k/`

### Dataset 3: Instagram Engagement dataset (for engagement predictor)
1. Search "Instagram engagement" on https://www.kaggle.com/datasets — a few options exist, e.g. search for datasets with likes/comments/hashtags columns. Pick one with at least a few thousand rows.
2. Download into `backend/train/data/instagram_engagement.csv`
3. **Open the CSV in Excel first** and check the actual column names, then edit `backend/train/train_engagement_rf.py` (the `CAPTION_COL`, `LIKES_COL`, `HASHTAGS_COL` variables near the top) to match.

### Step 10: Train the baseline toxicity model (do this first — it's fast)
```bash
cd backend/train
python train_toxicity_tfidf.py
```
Takes 2-5 minutes. At the end it prints a `classification_report` — **screenshot or copy these numbers**, you'll need them for your comparison table.

### Step 11: Train the upgraded DistilBERT model
```bash
python train_toxicity_distilbert.py
```
On a CPU laptop this will take 1-3 hours with the default 8,000-row subset. That's expected — let it run in the background while you work on other things. When done, it prints another `classification_report`.

**Now you have real numbers to compare**, e.g.:
| Model | F1 (micro) | Inference speed |
|---|---|---|
| TF-IDF + Logistic Regression | ~0.XX | fast |
| Fine-tuned DistilBERT | ~0.XX | slower, better on subtle cases |

This table IS your "9/10" upgrade — put it directly in your slide deck.

### Step 12: Switch the backend to use your fine-tuned model
Open `backend/ml/toxicity.py`, find this line near the top:
```python
USE_PRETRAINED = True
```
Change it to:
```python
USE_PRETRAINED = False
```
Restart the backend (`Ctrl+C` in that terminal, then `uvicorn main:app --reload --port 8000` again). Now the app uses YOUR model, not the borrowed one.

### Step 13: Train the engagement predictor

From the project root with the backend virtual environment active, run:

```bash
python backend/train/train_engagement_rf.py
```

The script prints MAE and R² and saves the model under `backend/ml/saved_models/`. Restart the backend to pick up the trained model.

---

## Evaluate caption quality

Since there's no dataset to "train against" for caption *quality*, do this instead:
1. Generate captions for ~20-30 different images using your app.
2. Show each image+caption pair to 5-10 people (classmates, friends).
3. Ask them to rate 1-5: "Does this caption feel natural and on-brand?"
4. Average the scores, make a simple bar chart (tone vs. average score is a nice angle — is "playful" rated higher than "corporate"?).
5. Put this chart in your deck as your evaluation evidence for the caption model.

---

## Deploy a demo

### Backend on Render
1. Push your `backend/` folder to a GitHub repo (create one at github.com if you don't have one).
2. Go to https://render.com → sign up with GitHub → "New Web Service" → connect your repo.
3. Settings:
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Deploy. Render gives you a URL like `https://brandguard-backend.onrender.com`.

**Note:** free tier has limited RAM — if BLIP fails to load, you may need to use a smaller model or upgrade to a paid tier for the demo. Mention this constraint in your report if you hit it — it's a legitimate real-world deployment tradeoff to discuss.

### Frontend on Vercel
1. Push `frontend/` to GitHub (same repo, different folder, or separate repo).
2. Go to https://vercel.com → sign up with GitHub → Import your repo → set root directory to `frontend`.
3. Set the frontend build environment variable `VITE_API_BASE_URL` to your backend origin, such as `https://brandguard-backend.onrender.com`.
4. Deploy. Vercel gives you a live link like `https://brandguard-ai.vercel.app` — **this is what goes on your resume.**

---

## Your resume line, once this is done

> **BrandGuard AI** — Full-stack AI content platform combining a fine-tuned DistilBERT toxicity classifier (F1: 0.XX vs 0.XX baseline), a BLIP-based caption generator, and a Random Forest engagement predictor. Built with FastAPI, React, and deployed on Render/Vercel. [live link] [GitHub]

Fill in your real F1 numbers once you've run Step 11.

---

## If something breaks
- If `pip install` fails, confirm that your Python 3.11 or 3.12 virtual environment is active.
- Backend won't start → check the terminal error, usually a missing package — `pip install <package name>`.
- If the frontend shows **API offline**, check that the backend started on port 8000. Select the connection status to retry. If the API connects but an AI action fails, check the backend logs for model download or inference errors.
- DistilBERT training too slow → lower `SUBSET_SIZE` in `train_toxicity_distilbert.py` to 3000-4000 rows.
