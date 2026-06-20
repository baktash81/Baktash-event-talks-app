// State Management
let appState = {
    title: 'BigQuery Release Notes',
    entries: [],
    categoriesCount: {},
    totalUpdates: 0,
    lastFetched: 'Never',
    currentFilter: 'all',
    searchQuery: '',
    selectedUpdateIds: new Set(), // Set of "entryId-updateIdx"
    allUpdatesMap: new Map() // maps "entryId-updateIdx" to full update object (with date and link)
};

// DOM Elements
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const feedEntriesContainer = document.getElementById('feed-entries-container');
const noResultsState = document.getElementById('no-results-state');

const totalUpdatesCount = document.getElementById('total-updates-count');
const categoryFiltersContainer = document.getElementById('category-filters-container');
const lastFetchedTime = document.getElementById('last-fetched-time');

const searchInput = document.getElementById('search-input');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const retryBtn = document.getElementById('retry-btn');

// Selection Sticky Bar Elements
const selectionBar = document.getElementById('selection-bar');
const selectionCountText = document.getElementById('selection-count-text');
const clearSelectionBtn = document.getElementById('clear-selection-btn');
const tweetSelectedBtn = document.getElementById('tweet-selected-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');

// Toast Element
const toastNotification = document.getElementById('toast-notification');
const toastMessage = document.getElementById('toast-message');

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    
    // Refresh Button Event
    refreshBtn.addEventListener('click', () => {
        if (!refreshBtn.classList.contains('loading')) {
            fetchReleaseNotes(true);
        }
    });
    
    // Retry Button Event
    retryBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Search Input Event (Debounced)
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            appState.searchQuery = e.target.value.toLowerCase().strip ? e.target.value.toLowerCase().trim() : e.target.value.toLowerCase();
            renderFeed();
        }, 250);
    });
    
    // Selection Bar Events
    clearSelectionBtn.addEventListener('click', clearAllSelections);
    tweetSelectedBtn.addEventListener('click', handleTweetSelected);
    
    // Modal Events
    closeModalBtn.addEventListener('click', closeComposerModal);
    cancelTweetBtn.addEventListener('click', closeComposerModal);
    publishTweetBtn.addEventListener('click', publishTweetToX);
    
    // Modal textarea characters count
    tweetTextarea.addEventListener('input', updateCharCount);
});

// Fetch Release Notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    refreshBtn.classList.add('loading');
    
    try {
        const response = await fetch(`/api/release-notes?refresh=${forceRefresh}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        if (data.error) {
            throw new Error(data.error);
        }
        
        // Update state
        appState.title = data.title;
        appState.entries = data.entries;
        appState.categoriesCount = data.categories_count;
        appState.totalUpdates = data.total_updates;
        appState.lastFetched = data.last_fetched;
        
        // Populate update map for selection actions
        appState.allUpdatesMap.clear();
        appState.entries.forEach(entry => {
            entry.updates.forEach((update, idx) => {
                const uniqueId = `${entry.id}-${idx}`;
                appState.allUpdatesMap.set(uniqueId, {
                    ...update,
                    entryId: entry.id,
                    index: idx,
                    date: entry.date,
                    link: entry.link
                });
            });
        });
        
        // Update Sidebar Info
        totalUpdatesCount.textContent = appState.totalUpdates;
        lastFetchedTime.textContent = appState.lastFetched;
        renderCategoryFilters();
        
        // Clear old selections on refresh
        clearAllSelections();
        
        // Render Notes
        showLoading(false);
        renderFeed();
        showToast('Release notes successfully updated!', 'success');
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showLoading(false, true, error.message);
        showToast('Failed to fetch release notes.', 'error');
    } finally {
        refreshBtn.classList.remove('loading');
    }
}

// Show/Hide page states
function showLoading(isLoading, isError = false, errMsg = '') {
    if (isLoading) {
        loadingState.style.display = 'flex';
        errorState.style.display = 'none';
        feedEntriesContainer.style.display = 'none';
        noResultsState.style.display = 'none';
    } else if (isError) {
        loadingState.style.display = 'none';
        errorState.style.display = 'flex';
        errorMessage.textContent = errMsg || 'Could not fetch release notes.';
        feedEntriesContainer.style.display = 'none';
        noResultsState.style.display = 'none';
    } else {
        loadingState.style.display = 'none';
        errorState.style.display = 'none';
        feedEntriesContainer.style.display = 'flex';
    }
}

// Render Sidebar Category Filters
function renderCategoryFilters() {
    // Keep the "All Updates" button
    const allBtn = document.getElementById('filter-all');
    document.getElementById('all-count').textContent = appState.totalUpdates;
    
    // Clear dynamic categories
    const dynamicButtons = categoryFiltersContainer.querySelectorAll('.category-btn:not(#filter-all)');
    dynamicButtons.forEach(btn => btn.remove());
    
    // Add active class correctly
    if (appState.currentFilter === 'all') {
        allBtn.classList.add('active');
    } else {
        allBtn.classList.remove('active');
    }
    
    allBtn.onclick = () => filterCategory('all');
    
    // Render rest of categories
    Object.entries(appState.categoriesCount)
        .sort((a, b) => b[1] - a[1]) // Sort by count descending
        .forEach(([catName, count]) => {
            const btn = document.createElement('button');
            btn.className = `category-btn ${appState.currentFilter === catName ? 'active' : ''}`;
            btn.setAttribute('data-category', catName);
            
            // Generate clean class representation for dots
            const safeClass = catName.toLowerCase().replace(/\s+/g, '-');
            
            btn.innerHTML = `
                <span class="dot ${safeClass}-dot"></span>
                <span class="cat-name">${catName}</span>
                <span class="cat-count">${count}</span>
            `;
            
            btn.onclick = () => filterCategory(catName);
            categoryFiltersContainer.appendChild(btn);
        });
}

function filterCategory(category) {
    appState.currentFilter = category;
    
    // Update active class in DOM
    const buttons = categoryFiltersContainer.querySelectorAll('.category-btn');
    buttons.forEach(btn => {
        if (btn.getAttribute('data-category') === category) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    renderFeed();
}

// Render Feed Content
function renderFeed() {
    feedEntriesContainer.innerHTML = '';
    
    let visibleEntriesCount = 0;
    
    appState.entries.forEach(entry => {
        // Filter updates in this entry
        const filteredUpdates = entry.updates.filter((update, idx) => {
            // Category Filter
            if (appState.currentFilter !== 'all' && update.category !== appState.currentFilter) {
                return false;
            }
            
            // Search Query Filter
            if (appState.searchQuery !== '') {
                const textMatch = update.content_text.toLowerCase().includes(appState.searchQuery);
                const categoryMatch = update.category.toLowerCase().includes(appState.searchQuery);
                return textMatch || categoryMatch;
            }
            
            return true;
        });
        
        if (filteredUpdates.length > 0) {
            visibleEntriesCount++;
            
            // Create Date Group Element
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            
            dateGroup.innerHTML = `
                <div class="date-header">
                    <h2 class="date-title">${entry.date}</h2>
                    <div class="date-line"></div>
                </div>
                <div class="update-cards-container" id="cards-container-${entry.id.replace(/[^a-zA-Z0-9]/g, '-')}">
                </div>
            `;
            
            feedEntriesContainer.appendChild(dateGroup);
            const cardsContainer = dateGroup.querySelector('.update-cards-container');
            
            // Render individual update cards inside date group
            filteredUpdates.forEach(update => {
                // Find global index back from our allUpdatesMap
                let originalIdx = entry.updates.indexOf(update);
                const uniqueId = `${entry.id}-${originalIdx}`;
                const isSelected = appState.selectedUpdateIds.has(uniqueId);
                
                const card = document.createElement('div');
                card.className = `update-card ${isSelected ? 'selected' : ''}`;
                card.setAttribute('data-id', uniqueId);
                
                const safeCatClass = update.category.toLowerCase().replace(/\s+/g, '-');
                
                card.innerHTML = `
                    <div class="card-selector">
                        <label class="checkbox-container">
                            <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleSelectUpdate('${uniqueId}', this.checked)">
                            <span class="checkmark"></span>
                        </label>
                    </div>
                    
                    <div class="update-body">
                        <div class="update-meta">
                            <span class="category-badge ${safeCatClass}">${update.category}</span>
                            <div class="card-actions">
                                <button class="btn-tweet-sm" onclick="triggerTweetSingle('${uniqueId}')">
                                    <svg viewBox="0 0 24 24" width="13" height="13">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" fill="currentColor"/>
                                    </svg>
                                    <span>Tweet</span>
                                </button>
                            </div>
                        </div>
                        <div class="update-text">
                            ${update.content_html}
                        </div>
                    </div>
                `;
                
                cardsContainer.appendChild(card);
            });
        }
    });
    
    // Toggle empty/results display
    if (visibleEntriesCount === 0) {
        noResultsState.style.display = 'flex';
        feedEntriesContainer.style.display = 'none';
    } else {
        noResultsState.style.display = 'none';
        feedEntriesContainer.style.display = 'flex';
    }
}

// Handle Checkbox Selection
function toggleSelectUpdate(uniqueId, isChecked) {
    if (isChecked) {
        appState.selectedUpdateIds.add(uniqueId);
    } else {
        appState.selectedUpdateIds.delete(uniqueId);
    }
    
    // Toggle visual selected class on card
    const card = document.querySelector(`.update-card[data-id="${uniqueId}"]`);
    if (card) {
        if (isChecked) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    }
    
    updateSelectionBar();
}

// Update the Selection Floating Bar UI
function updateSelectionBar() {
    const selectedCount = appState.selectedUpdateIds.size;
    if (selectedCount > 0) {
        selectionCountText.textContent = `${selectedCount} update${selectedCount > 1 ? 's' : ''} selected`;
        selectionBar.classList.add('active');
    } else {
        selectionBar.classList.remove('active');
    }
}

// Clear all Checkbox Selections
function clearAllSelections() {
    appState.selectedUpdateIds.clear();
    
    // Reset all checkboxes in the DOM
    const checkboxes = feedEntriesContainer.querySelectorAll('.checkbox-container input');
    checkboxes.forEach(cb => cb.checked = false);
    
    const cards = feedEntriesContainer.querySelectorAll('.update-card');
    cards.forEach(card => card.classList.remove('selected'));
    
    updateSelectionBar();
}

// Format default Tweet body text
function generateDefaultTweet(selectedIdsArray) {
    if (selectedIdsArray.length === 1) {
        const up = appState.allUpdatesMap.get(selectedIdsArray[0]);
        const date = up.date;
        const cat = up.category;
        const cleanText = up.content_text;
        const link = up.link || "https://docs.cloud.google.com/bigquery/docs/release-notes";
        
        let header = `BigQuery Update [${cat}] (${date}):\n`;
        let footer = `\n\nRead more: ${link}`;
        let maxTextLen = 280 - header.length - footer.length;
        
        let bodyText = cleanText;
        if (bodyText.length > maxTextLen) {
            bodyText = bodyText.substring(0, maxTextLen - 3) + "...";
        }
        
        return `${header}${bodyText}${footer}`;
    } else {
        // Multi-select tweet formatting
        const link = "https://docs.cloud.google.com/bigquery/docs/release-notes";
        let header = `Latest BigQuery updates from GCP:\n`;
        let footer = `\n\nFull notes: ${link}`;
        
        let updatesList = "";
        for (let i = 0; i < selectedIdsArray.length; i++) {
            const up = appState.allUpdatesMap.get(selectedIdsArray[i]);
            
            // Format single bullet item
            let textSnippet = up.content_text;
            let itemText = `• [${up.category}] ${textSnippet}`;
            
            // Make sure individual item isn't too long to crowd out others
            if (itemText.length > 80) {
                itemText = itemText.substring(0, 77) + "...";
            }
            updatesList += itemText + "\n";
        }
        
        let fullTweet = `${header}${updatesList}${footer}`;
        if (fullTweet.length > 280) {
            // Hard limit checks and truncates the list to fit within 280 characters
            let maxListLen = 280 - header.length - footer.length;
            let truncatedList = updatesList.substring(0, maxListLen - 3) + "...";
            fullTweet = `${header}${truncatedList}${footer}`;
        }
        
        return fullTweet;
    }
}

// Single Tweet click handler
function triggerTweetSingle(uniqueId) {
    const defaultText = generateDefaultTweet([uniqueId]);
    openComposerModal(defaultText);
}

// Multi Tweet Selection bar click handler
function handleTweetSelected() {
    const selectedIdsArray = Array.from(appState.selectedUpdateIds);
    if (selectedIdsArray.length === 0) return;
    
    const defaultText = generateDefaultTweet(selectedIdsArray);
    openComposerModal(defaultText);
}

// Open Tweet Composer Modal
function openComposerModal(text) {
    tweetTextarea.value = text;
    updateCharCount();
    tweetModal.classList.add('active');
    
    // Focus textarea
    setTimeout(() => tweetTextarea.focus(), 150);
}

// Close Tweet Composer Modal
function closeComposerModal() {
    tweetModal.classList.remove('active');
}

// Update Character count live indicator
function updateCharCount() {
    const length = tweetTextarea.value.length;
    charCount.textContent = length;
    
    // Styling class triggers depending on lengths
    if (length > 280) {
        charCount.parentElement.className = 'char-count-container error';
        publishTweetBtn.disabled = true;
    } else if (length > 260) {
        charCount.parentElement.className = 'char-count-container warning';
        publishTweetBtn.disabled = false;
    } else {
        charCount.parentElement.className = 'char-count-container';
        publishTweetBtn.disabled = false;
    }
}

// Trigger X/Twitter share intent popup window
function publishTweetToX() {
    const tweetText = tweetTextarea.value;
    if (tweetText.length > 280) {
        showToast('Tweet content exceeds the 280 character limit!', 'error');
        return;
    }
    
    // Format URI component correctly
    const encodedText = encodeURIComponent(tweetText);
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    // Open Twitter web intent in a new tab/window
    window.open(intentUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
    
    closeComposerModal();
    showToast('Redirected to Twitter/X to share!', 'success');
}

// Toast notification helper
let toastTimeout;
function showToast(message, type = 'info') {
    clearTimeout(toastTimeout);
    
    toastMessage.textContent = message;
    toastNotification.className = 'toast'; // reset
    
    if (type === 'success') toastNotification.classList.add('success');
    if (type === 'error') toastNotification.classList.add('error');
    
    toastNotification.classList.add('active');
    
    toastTimeout = setTimeout(() => {
        toastNotification.classList.remove('active');
    }, 4000);
}
