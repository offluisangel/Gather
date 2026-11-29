// src/js/picker.js

class MediaPicker {
    constructor() {
        this.overlay = null;
        this.selectedItems = new Set();
        this.mediaItems = [];
        this.onDownload = null;
        this.isSubmitting = false;
    }

    /**
     * Show the picker with a list of media items.
     * @param {Array} items - Array of { url, thumbnailUrl, isVideo, fileName }
     * @param {Function} onDownload - Called with array of selected items after confirm
     * @param {Object} [options]
     * @param {boolean} [options.preselectAll=true] - Whether all items start selected
     */
    show(items, onDownload, options = {}) {
        if (this.overlay) this.destroy();

        const { preselectAll = true } = options;
        this.mediaItems = items;
        this.onDownload = onDownload;
        this.isSubmitting = false;
        this.selectedItems = new Set();
        if (preselectAll) {
            items.forEach((_, i) => this.selectedItems.add(i));
        }

        this.overlay = document.createElement('div');
        this.overlay.className = 'ig-picker-overlay';

        // Close on background click
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.destroy();
        });

        const panel = document.createElement('div');
        panel.className = 'ig-picker-panel';

        // --- Header ---
        const header = document.createElement('div');
        header.className = 'ig-picker-header';
        header.innerHTML = `
            <div>
                <div class="ig-picker-title">Select media</div>
                <div class="ig-picker-subtitle">${items.length} item${items.length !== 1 ? 's' : ''} available</div>
            </div>
            <button class="ig-picker-close" id="ig-picker-close-btn" title="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>`;
        header.querySelector('#ig-picker-close-btn').addEventListener('click', () => this.destroy());

        // --- Select All ---
        const selectAllRow = document.createElement('div');
        selectAllRow.className = 'ig-picker-select-all';
        selectAllRow.tabIndex = 0;
        selectAllRow.setAttribute('role', 'checkbox');
        selectAllRow.setAttribute('aria-checked', preselectAll && items.length > 0);
        
        const selectAllCheckbox = this._makeCheckbox(preselectAll && items.length > 0);
        const selectAllLabel = document.createElement('span');
        selectAllLabel.textContent = preselectAll && items.length > 0 ? 'Clear selection' : 'Select all';
        selectAllRow.appendChild(selectAllCheckbox);
        selectAllRow.appendChild(selectAllLabel);
        selectAllRow.addEventListener('click', () => {
            const allSelected = this.selectedItems.size === items.length;
            if (allSelected) {
                this.selectedItems.clear();
                selectAllCheckbox.classList.remove('selected');
                selectAllLabel.textContent = 'Select all';
                selectAllRow.setAttribute('aria-checked', 'false');
            } else {
                items.forEach((_, i) => this.selectedItems.add(i));
                selectAllCheckbox.classList.add('selected');
                selectAllLabel.textContent = 'Clear selection';
                selectAllRow.setAttribute('aria-checked', 'true');
            }
            this.overlay.querySelectorAll('.ig-picker-item').forEach((el, i) => {
                el.classList.toggle('selected', this.selectedItems.has(i));
            });
            this._updateDownloadBtn();
        });
        selectAllRow.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectAllRow.click();
            }
        });

        // --- Grid ---
        const grid = document.createElement('div');
        grid.className = 'ig-picker-grid';

        items.forEach((item, index) => {
            const cell = document.createElement('div');
            cell.className = 'ig-picker-item';
            cell.tabIndex = 0;
            cell.setAttribute('role', 'option');
            cell.setAttribute('aria-selected', this.selectedItems.has(index));
            if (this.selectedItems.has(index)) {
                cell.classList.add('selected');
            }

            const img = document.createElement('img');
            img.src = item.thumbnailUrl;
            img.loading = 'lazy';
            cell.appendChild(img);

            // Checkmark indicator
            const check = document.createElement('div');
            check.className = 'ig-check';
            check.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
            cell.appendChild(check);

            // Video badge
            if (item.isVideo) {
                const badge = document.createElement('div');
                badge.className = 'ig-video-badge';
                badge.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg> Video`;
                cell.appendChild(badge);
            }

            cell.addEventListener('click', () => {
                if (this.selectedItems.has(index)) {
                    this.selectedItems.delete(index);
                    cell.classList.remove('selected');
                    cell.setAttribute('aria-selected', 'false');
                } else {
                    this.selectedItems.add(index);
                    cell.classList.add('selected');
                    cell.setAttribute('aria-selected', 'true');
                }
                // Update "select all" toggle
                const allSelected = this.selectedItems.size === items.length;
                selectAllCheckbox.classList.toggle('selected', allSelected);
                selectAllLabel.textContent = allSelected ? 'Clear selection' : 'Select all';
                selectAllRow.setAttribute('aria-checked', allSelected);
                this._updateDownloadBtn();
            });
            cell.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    cell.click();
                }
            });

            grid.appendChild(cell);
        });

        // --- Footer ---
        const footer = document.createElement('div');
        footer.className = 'ig-picker-footer';

        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'ig-picker-download-btn';
        downloadBtn.id = 'ig-picker-download-btn';
        downloadBtn.addEventListener('click', async () => {
            if (this.isSubmitting) return;

            const selected = [...this.selectedItems].sort().map(i => items[i]);
            if (selected.length === 0) return;

            this.isSubmitting = true;
            downloadBtn.disabled = true;

            const onDownloadHandler = this.onDownload;
            this.destroy();
            if (onDownloadHandler) await Promise.resolve(onDownloadHandler(selected));
        });
        footer.appendChild(downloadBtn);

        panel.appendChild(header);
        panel.appendChild(selectAllRow);
        panel.appendChild(grid);
        panel.appendChild(footer);
        this.overlay.appendChild(panel);
        document.body.appendChild(this.overlay);

        this._updateDownloadBtn();
    }

    showCarousel(items, onDownload) {
        if (this.overlay) this.destroy();

        const dialog = document.createElement('dialog');
        dialog.className = 'ig-carousel-panel';
        dialog.setAttribute('aria-labelledby', 'ig-carousel-title');
        const icon = path => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
        const check = `<span class="ig-carousel-check">${icon('m5 12 5 5L20 7')}</span>`;
        dialog.innerHTML = `
            <header class="ig-carousel-header">
                <div><h2 id="ig-carousel-title">Select media</h2><p>${items.length} items available</p></div>
                <button type="button" class="ig-carousel-icon" aria-label="Close" autofocus>${icon('m6 6 12 12M18 6 6 18')}</button>
            </header>
            <div class="ig-carousel-toolbar">
                <span class="ig-carousel-count" role="status"></span>
                <button type="button" class="ig-carousel-select-all">Select all</button>
            </div>
            <div class="ig-carousel-preview-bar" hidden>
                <button type="button" class="ig-carousel-back">Back to grid</button>
                <h3 class="ig-carousel-position" tabindex="-1" aria-live="polite"></h3>
            </div>
            <div class="ig-carousel-view">
                <ol class="ig-carousel-grid" aria-label="Carousel items"></ol>
                <div id="ig-carousel-preview" hidden>
                    <div class="ig-carousel-frame"></div>
                    <div class="ig-carousel-pager">
                        <button type="button" class="ig-carousel-icon" aria-label="Previous item">${icon('m14 6-6 6 6 6')}</button>
                        <button type="button" class="ig-carousel-choose" aria-pressed="false">${check}<span></span></button>
                        <button type="button" class="ig-carousel-icon" aria-label="Next item">${icon('m10 6 6 6-6 6')}</button>
                    </div>
                </div>
            </div>
            <footer class="ig-carousel-footer">
                <button type="button" class="ig-carousel-download">${icon('M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4')}<span></span></button>
            </footer>`;

        const find = selector => dialog.querySelector(selector);
        const toolbar = find('.ig-carousel-toolbar');
        const count = find('.ig-carousel-count');
        const selectAll = find('.ig-carousel-select-all');
        const previewBar = find('.ig-carousel-preview-bar');
        const position = find('.ig-carousel-position');
        const view = find('.ig-carousel-view');
        const grid = find('.ig-carousel-grid');
        const preview = find('#ig-carousel-preview');
        const frame = find('.ig-carousel-frame');
        const previous = find('[aria-label="Previous item"]');
        const next = find('[aria-label="Next item"]');
        const choose = find('.ig-carousel-choose');
        const download = find('.ig-carousel-download');
        const selected = new Set();
        const selectionButtons = [];
        let active = null;
        let opener = null;
        let gridScroll = 0;

        const syncSelection = () => {
            selectionButtons.forEach((button, index) => button.setAttribute('aria-pressed', selected.has(index)));
            count.textContent = `${selected.size} selected`;
            selectAll.textContent = selected.size === items.length ? 'Clear selection' : 'Select all';
            download.disabled = selected.size === 0;
            download.lastElementChild.textContent = selected.size
                ? `Download ${selected.size} item${selected.size === 1 ? '' : 's'}` : 'Select media to download';
            if (active !== null) {
                const isSelected = selected.has(active);
                choose.setAttribute('aria-pressed', isSelected);
                choose.lastElementChild.textContent = isSelected ? 'Selected' : 'Select item';
            }
        };
        const toggle = index => {
            if (selected.has(index)) selected.delete(index);
            else selected.add(index);
            syncSelection();
        };
        const visual = (item, full, label) => {
            const placeholder = document.createElement('span');
            placeholder.textContent = 'Preview unavailable';
            const url = item.isVideo ? item.thumbnailUrl : (full ? item.url : item.thumbnailUrl);
            if (!url || (item.isVideo && url === item.url)) return placeholder;
            const img = document.createElement('img');
            img.alt = full ? label : '';
            if (!full) img.loading = 'lazy';
            img.addEventListener('error', () => img.replaceWith(placeholder), { once: true });
            img.src = url;
            return img;
        };
        const renderPreview = () => {
            const item = items[active];
            const type = item.isVideo ? 'Video' : 'Image';
            position.textContent = `${type} ${active + 1} of ${items.length}`;
            frame.replaceChildren(visual(item, true, item.isVideo ? `Poster for video ${active + 1}` : `Image ${active + 1}`));
            const focused = document.activeElement;
            previous.disabled = active === 0;
            next.disabled = active === items.length - 1;
            if ((focused === previous && previous.disabled) || (focused === next && next.disabled)) {
                position.focus({ preventScroll: true });
            }
            syncSelection();
        };
        const openPreview = (index, button) => {
            gridScroll = view.scrollTop;
            dialog.style.height = `${dialog.offsetHeight}px`;
            opener = button;
            opener.setAttribute('aria-expanded', 'true');
            active = index;
            toolbar.hidden = grid.hidden = true;
            previewBar.hidden = preview.hidden = false;
            renderPreview();
            view.scrollTop = 0;
            position.focus({ preventScroll: true });
        };
        const backToGrid = () => {
            active = null;
            previewBar.hidden = preview.hidden = true;
            frame.replaceChildren();
            toolbar.hidden = grid.hidden = false;
            dialog.style.height = '';
            view.scrollTop = gridScroll;
            opener.setAttribute('aria-expanded', 'false');
            opener.focus({ preventScroll: true });
        };

        items.forEach((item, index) => {
            const cell = document.createElement('li');
            cell.className = 'ig-carousel-item';
            const label = `${item.isVideo ? 'video' : 'image'} ${index + 1}`;
            cell.innerHTML = `
                <button type="button" class="ig-carousel-select" aria-label="Select ${label}">
                    <span class="ig-carousel-thumbnail"></span>
                    <span class="ig-carousel-label">${check}${String(index + 1).padStart(2, '0')}</span>
                </button>
                <button type="button" class="ig-carousel-icon ig-carousel-expand" aria-label="Preview ${label}" aria-controls="ig-carousel-preview" aria-expanded="false">${icon('M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')}</button>`;
            const [select, expand] = cell.querySelectorAll('button');
            const thumbnail = cell.querySelector('.ig-carousel-thumbnail');
            thumbnail.append(visual(item, false, label));
            if (item.isVideo) thumbnail.insertAdjacentHTML('beforeend', '<span class="ig-carousel-video">Video</span>');
            select.addEventListener('click', () => toggle(index));
            expand.addEventListener('click', () => openPreview(index, expand));
            selectionButtons.push(select);
            grid.append(cell);
        });

        const close = () => {
            dialog.close();
            this.destroy();
        };
        find('[aria-label="Close"]').addEventListener('click', close);
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            close();
        });
        // Backdrop events are retargeted to the dialog; clicks on its padding are not dismissals.
        const isBackdrop = event => {
            if (event.target !== dialog) return false;
            const { left, right, top, bottom } = dialog.getBoundingClientRect();
            return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
        };
        let startedOnBackdrop = false;
        dialog.addEventListener('pointerdown', event => { startedOnBackdrop = isBackdrop(event); });
        dialog.addEventListener('click', event => { if (startedOnBackdrop && isBackdrop(event)) close(); });
        dialog.addEventListener('keydown', event => {
            if (event.key === 'Escape' && active !== null) {
                event.preventDefault();
                backToGrid();
            }
        });
        find('.ig-carousel-back').addEventListener('click', backToGrid);
        previous.addEventListener('click', () => { active -= 1; renderPreview(); });
        next.addEventListener('click', () => { active += 1; renderPreview(); });
        choose.addEventListener('click', () => toggle(active));
        selectAll.addEventListener('click', () => {
            if (selected.size === items.length) selected.clear();
            else items.forEach((_, index) => selected.add(index));
            syncSelection();
        });
        download.addEventListener('click', () => {
            if (!selected.size) return;
            close();
            onDownload(items.filter((_, index) => selected.has(index)));
        });

        this.overlay = dialog;
        document.body.append(dialog);
        syncSelection();
        dialog.showModal();
    }

    _makeCheckbox(selected) {
        const el = document.createElement('div');
        el.className = 'ig-check' + (selected ? ' selected' : '');
        el.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        return el;
    }

    _updateDownloadBtn() {
        const btn = this.overlay ? this.overlay.querySelector('#ig-picker-download-btn') : null;
        if (!btn) return;
        const count = this.selectedItems.size;
        btn.disabled = count === 0;
        let label;
        if (count === 0) {
            label = 'Select media to download';
        } else if (count === 1) {
            label = 'Download 1 item';
        } else {
            label = `Download ${count} items`;
        }
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            ${label}`;
    }

    destroy() {
        if (this.overlay && this.overlay.parentNode) {
            this.overlay.parentNode.removeChild(this.overlay);
        }
        this.overlay = null;
        this.selectedItems = new Set();
        this.isSubmitting = false;
    }
}

window.mediaPicker = new MediaPicker();
