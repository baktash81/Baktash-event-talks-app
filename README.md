# BigQuery Release Notes Hub 🚀

A sleek, responsive, and modern dashboard built with **Python Flask** and **Vanilla HTML, CSS, and JS** to track, search, filter, and tweet the latest Google Cloud BigQuery release notes.

## Features

- **Real-time Parsing**: Fetches the official Google Cloud BigQuery release notes RSS feed directly (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- **Dynamic Content Splitting**: Automatically parses daily entries and separates individual updates by category (e.g. `Feature`, `Announcement`, `Issue`, `Breaking Change`, etc.).
- **Category Filter Tabs**: Sidebar containing dynamic filters showing the count of updates per category.
- **Search Bar**: Quick, local text-based filtering of release note headings and description content.
- **X/Twitter Share Integration**:
  - **Single Tweet**: Directly tweet a specific update.
  - **Multi-Select Tweet**: Select multiple updates using checkboxes, compose a summarized bulleted list, and tweet them together.
  - **Live Composer Modal**: Edit the tweet with a character count tracker ensuring the text is within X's 280-character limit before posting.
- **Theme/Aesthetics**: Curated dark dashboard theme with neon GCP and Twitter brand colors, glassmorphic cards, smooth hover transitions, and a micro-animated refresh spinner.
- **CORS Mitigation**: Backend feed-fetching proxy prevents browser cross-origin blocking issues.

## Project Structure

```
agy-cli-projects/
├── app.py                   # Flask server & XML parsing engine
├── requirements.txt         # Project dependencies
├── templates/
│   └── index.html           # Main dashboard template
└── static/
    ├── css/
    │   └── style.css        # Custom dark-theme stylesheet
    └── js/
        └── app.js           # Frontend feed state, search, selection, & composer logic
```

## Setup & Running Instructions

### 1. Requirements

Ensure you have Python 3 installed.

### 2. Install Dependencies

Using the virtual environment (`.venv`) created inside the workspace:

```bash
# Activate the virtual environment
source .venv/bin/activate

# Install requirements
pip install -r requirements.txt
```

### 3. Run the Application

Start the Flask development server:

```bash
python app.py
```

The application will start running on [http://127.0.0.1:5001](http://127.0.0.1:5001).

### 4. Direct Tweet Actions

1. Hover over any update card to reveal the **Tweet** button.
2. Clicking it opens the **Tweet Composer Modal** where you can refine the text and view the character count.
3. Click **Post to X** to open a new tab with the pre-filled Twitter Web Intent URL.
4. Alternatively, check the boxes on multiple updates to reveal the sticky bottom toolbar and click **Tweet Selection** to share a combined summary.
