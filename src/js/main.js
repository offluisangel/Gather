const IG_BASE_URL = window.location.origin + '/';
const IG_SHORTCODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const IG_POST_REGEX = /\/(p|tv|reel|reels)\/([A-Za-z0-9_-]*)(\/?)/;
const IG_STORY_REGEX = /\/(stories)\/(.*?)\/(\d*)(\/?)/;
const IG_HIGHLIGHT_REGEX = /\/(stories)\/(highlights)\/(\d*)(\/?)/;
let isDownloadFlowRunning = false;

window.GatherCore = {
    downloadPostPhotos,
    downloadStoryPhotos,
    saveMedia,
    downloadMediaBatch,
    fetchWithTimeoutAndRetry,
    getPostIdFromApi,
    getPostPhotos
};

// Listen for clicks on the Extension Icon
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
    if (request.action === "DOWNLOAD_MEDIA") {
        if (isDownloadFlowRunning) return;

        isDownloadFlowRunning = true;
        const path = window.location.pathname;
        let analyzingToast = null;
        const reportError = (title, description) => {
            window.toast?.finish(analyzingToast, 'error', { title, description });
            analyzingToast = null;
        };

        try {
            if (window.toast) analyzingToast = window.toast.loading({ title: 'Finding media\u2026', description: 'Checking this Instagram page' });

            function showPickerAndDownload(data, type, id) {
                if (!data || !data.media || data.media.length === 0) {
                    reportError('No media found', 'We couldn\u2019t find downloadable media here.');
                    return;
                }
                const items = data.media.map((m, i) => ({
                    url: m.url,
                    thumbnailUrl: m.isVideo
                        ? (m.thumbnailUrl || m.url) // fallback
                        : m.url,
                    isVideo: m.isVideo,
                    fileName: `${data.user.username}_${type}_${id}_${i}.${m.isVideo ? 'mp4' : 'jpg'}`
                }));

                if (items.length === 1) {
                    // Only one item — download directly without picker
                    const progressToast = analyzingToast;
                    analyzingToast = null;
                    return saveMedia(items[0].url, items[0].fileName, { progressToast });
                } else {
                    if (type === 'post') {
                        return window.mediaPicker.showCarousel(items, downloadMediaBatch);
                    }
                    const shouldPreselectAll = type !== 'post';
                    window.mediaPicker.show(items, (selected) => {
                        return downloadMediaBatch(selected);
                    }, { preselectAll: shouldPreselectAll });
                }
            }

            // 1. Post or Reels
            const postMatch = path.match(IG_POST_REGEX);
            if (postMatch) {
                const shortcode = postMatch[2];
                const data = await downloadPostPhotos(shortcode);
                await showPickerAndDownload(data, 'post', shortcode);
                return;
            }

            // 2. Highlights
            const highlightMatch = path.match(IG_HIGHLIGHT_REGEX);
            if (highlightMatch) {
                const highlightId = highlightMatch[3];
                const data = await downloadStoryPhotos(null, highlightId);
                await showPickerAndDownload(data, 'highlight', highlightId);
                return;
            }

            // 3. Story
            const storyMatch = path.match(IG_STORY_REGEX);
            if (storyMatch) {
                const username = storyMatch[2];
                const data = await downloadStoryPhotos(username);
                await showPickerAndDownload(data, 'story', username);
                return;
            }

            // If nothing matched
            reportError('Open supported content', 'Go to a post, reel, story, or highlight and try again.');

        } catch (err) {
            console.error(err);
            reportError('Something went wrong', 'Try again in a moment.');
        } finally {
            if (window.toast) window.toast.remove(analyzingToast);
            isDownloadFlowRunning = false;
        }
    }
});
