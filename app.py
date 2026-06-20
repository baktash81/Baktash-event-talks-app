import os
import re
import time
import requests
import feedparser
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_EXPIRY = 300  # 5 minutes cache

# In-memory cache
feed_cache = {
    "data": None,
    "last_updated": 0
}

def clean_html_to_text(html):
    """Converts HTML content to clean plain text for tweeting."""
    text = html
    # Replace code blocks/tags with standard text representation
    text = re.sub(r'<code>(.*?)</code>', r'\1', text)
    # Replace links with text (URL)
    text = re.sub(r'<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)</a>', r'\2 (\1)', text)
    # Remove all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_entry_content(html):
    """Splits an entry's content by h3 headers to extract individual updates."""
    parts = re.split(r'<h3>(.*?)</h3>', html)
    updates = []
    
    if len(parts) > 1:
        # The first part is anything before the first h3 (usually empty or spacing)
        for i in range(1, len(parts), 2):
            category = parts[i].strip()
            content = parts[i+1].strip() if i+1 < len(parts) else ""
            updates.append({
                "category": category,
                "content_html": f"<h3>{category}</h3>{content}",  # Put the heading back inside for rendering
                "content_text": clean_html_to_text(content)
            })
    else:
        # Fallback if no <h3> tags are found
        updates.append({
            "category": "General",
            "content_html": html,
            "content_text": clean_html_to_text(html)
        })
    return updates

def get_release_notes(force_refresh=False):
    """Fetches and parses release notes from the RSS feed, using cache if fresh."""
    now = time.time()
    
    if not force_refresh and feed_cache["data"] and (now - feed_cache["last_updated"] < CACHE_EXPIRY):
        return feed_cache["data"]
        
    try:
        # Use a short timeout to keep the app responsive
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        feed = feedparser.parse(response.content)
        
        entries = []
        categories_count = {}
        
        for entry in feed.entries:
            # Google Cloud Release Notes Atom feed usually uses 'updated' for date
            # and 'content' for the body
            date_str = entry.get('title', 'Unknown Date')
            updated_str = entry.get('updated', '')
            link = entry.get('link', '')
            entry_id = entry.get('id', '')
            
            raw_content = ""
            if entry.get('content'):
                raw_content = entry.get('content')[0].value
            elif entry.get('summary'):
                raw_content = entry.get('summary')
                
            updates = parse_entry_content(raw_content)
            
            for update in updates:
                cat = update["category"]
                categories_count[cat] = categories_count.get(cat, 0) + 1
                
            entries.append({
                "id": entry_id,
                "date": date_str,
                "updated": updated_str,
                "link": link,
                "updates": updates
            })
            
        data = {
            "title": feed.feed.get('title', 'BigQuery Release Notes'),
            "entries": entries,
            "categories_count": categories_count,
            "total_updates": sum(categories_count.values()),
            "last_fetched": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(now))
        }
        
        feed_cache["data"] = data
        feed_cache["last_updated"] = now
        return data
        
    except Exception as e:
        print(f"Error fetching release notes: {e}")
        # Return stale cache if available, else raise exception
        if feed_cache["data"]:
            return feed_cache["data"]
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def api_release_notes():
    force = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data = get_release_notes(force_refresh=force)
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, debug=True)
