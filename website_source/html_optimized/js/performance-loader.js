/**
 * RIVOT Motors - Performance Optimized Image Loader
 * Key Optimizations:
 * 1. Load only first 5 frames initially for instant display
 * 2. Lazy load remaining frames in background
 * 3. Load component sequences only when user scrolls near them
 * 4. Use IntersectionObserver for efficient scroll detection
 * 5. Batch load images to prevent browser overload
 */

(function() {
    'use strict';

    // Configuration
    const CONFIG = {
        INITIAL_FRAMES: 5,           // Frames to load before showing content
        BATCH_SIZE: 10,              // Images per batch
        BATCH_DELAY: 100,            // Delay between batches (ms)
        PRELOAD_THRESHOLD: 0.5,      // How far before section to start loading
        TOTAL_FRAMES: 120,
        SCOOTER_FOLDER: 'grayscooty'
    };

    // State management
    const state = {
        loadedComponents: new Set(),
        loadingComponents: new Set(),
        scooterFramesLoaded: false,
        initialLoadComplete: false
    };

    // Component folders in scroll order
    const componentFolders = [
        "battery", "controler", "motor", "rim", "apu", "chassis", "headlight",
        "chargingCable", "body", "chargingport", "dashboard", "boost", "bootspace"
    ];

    // DOM Elements
    let loaderOverlay, progressBar, progressText, viewer, sequenceImage;

    /**
     * Initialize loader elements
     */
    function initElements() {
        loaderOverlay = document.getElementById('loaderOverlay');
        progressBar = document.getElementById('progressFill');
        progressText = document.getElementById('progressText');
        viewer = document.getElementById('viewer');
        sequenceImage = document.getElementById('sequenceImage');
    }

    /**
     * Update progress UI
     */
    function updateProgress(percent, message = 'Loading...') {
        if (progressBar) progressBar.style.width = `${percent}%`;
        if (progressText) progressText.textContent = `${message} ${Math.round(percent)}%`;
    }

    /**
     * Load a single image with promise
     */
    function loadImage(src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ success: true, src });
            img.onerror = () => resolve({ success: false, src });
            img.src = src;
        });
    }

    /**
     * Format frame number to 4-digit string
     */
    function formatFrame(num) {
        return String(num).padStart(4, '0');
    }

    /**
     * Load frames in batches to prevent browser overload
     */
    async function loadFramesInBatches(folder, startFrame, endFrame, onProgress) {
        const frames = [];
        for (let i = startFrame; i <= endFrame; i++) {
            frames.push(`${folder}/${formatFrame(i)}.webp`);
        }

        let loaded = 0;
        const total = frames.length;

        for (let i = 0; i < frames.length; i += CONFIG.BATCH_SIZE) {
            const batch = frames.slice(i, i + CONFIG.BATCH_SIZE);
            await Promise.all(batch.map(loadImage));
            loaded += batch.length;
            if (onProgress) onProgress(loaded, total);
            
            // Small delay between batches to let browser breathe
            if (i + CONFIG.BATCH_SIZE < frames.length) {
                await new Promise(r => setTimeout(r, CONFIG.BATCH_DELAY));
            }
        }
    }

    /**
     * Initial fast load - only load first few frames
     */
    async function fastInitialLoad() {
        const criticalFrames = [];
        
        // Load only first 5 frames of scooter
        for (let i = 1; i <= CONFIG.INITIAL_FRAMES; i++) {
            criticalFrames.push(`${CONFIG.SCOOTER_FOLDER}/${formatFrame(i)}.webp`);
        }
        
        // Load logo
        criticalFrames.push('img/logo.png');
        criticalFrames.push('img/360-rotation.png');

        let loaded = 0;
        const total = criticalFrames.length;

        await Promise.all(criticalFrames.map(async (src) => {
            await loadImage(src);
            loaded++;
            updateProgress((loaded / total) * 100, 'Loading...');
        }));

        return true;
    }

    /**
     * Show content and hide loader
     */
    function showContent() {
        if (loaderOverlay) {
            loaderOverlay.style.opacity = '0';
            setTimeout(() => {
                loaderOverlay.style.display = 'none';
            }, 300);
        }
        
        if (viewer) {
            viewer.style.display = 'flex';
        }
        
        if (sequenceImage) {
            sequenceImage.src = `${CONFIG.SCOOTER_FOLDER}/0001.webp`;
        }

        // Show rotation icon
        const rotationIcon = document.querySelector('.rotation-icon-container');
        if (rotationIcon) {
            rotationIcon.style.display = 'flex';
            rotationIcon.style.opacity = '0.8';
        }

        state.initialLoadComplete = true;
        
        // Trigger initial animations
        triggerInitialAnimations();
    }

    /**
     * Trigger initial page animations
     */
    function triggerInitialAnimations() {
        setTimeout(() => {
            const nx100 = document.getElementById('nx100');
            const performance = document.getElementById('performance');
            const description = document.getElementById('description');
            
            if (nx100) nx100.style.animation = 'slideUp 3s ease-out forwards';
            setTimeout(() => {
                if (performance) performance.style.animation = 'slideUp 2s ease-out forwards';
            }, 3000);
            setTimeout(() => {
                if (description) description.style.animation = 'slideUp 2s ease-out forwards';
            }, 4000);
        }, 100);
    }

    /**
     * Background load remaining scooter frames
     */
    async function loadRemainingScooterFrames() {
        if (state.scooterFramesLoaded) return;
        
        await loadFramesInBatches(
            CONFIG.SCOOTER_FOLDER,
            CONFIG.INITIAL_FRAMES + 1,
            CONFIG.TOTAL_FRAMES
        );
        
        state.scooterFramesLoaded = true;
    }

    /**
     * Load a specific component's images
     */
    async function loadComponent(folder) {
        if (state.loadedComponents.has(folder) || state.loadingComponents.has(folder)) {
            return;
        }

        state.loadingComponents.add(folder);
        
        try {
            await loadFramesInBatches(folder, 1, CONFIG.TOTAL_FRAMES);
            state.loadedComponents.add(folder);
        } catch (error) {
            console.error(`Error loading ${folder}:`, error);
        } finally {
            state.loadingComponents.delete(folder);
        }
    }

    /**
     * Setup Intersection Observer for lazy loading components
     */
    function setupLazyLoading() {
        const observerOptions = {
            root: null,
            rootMargin: '100% 0px', // Start loading when 1 viewport away
            threshold: 0
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const sectionIndex = parseInt(entry.target.id.replace('section', '')) - 1;
                    
                    if (sectionIndex >= 0 && sectionIndex < componentFolders.length) {
                        const folder = componentFolders[sectionIndex];
                        loadComponent(folder);
                        
                        // Preload next component
                        if (sectionIndex + 1 < componentFolders.length) {
                            loadComponent(componentFolders[sectionIndex + 1]);
                        }
                    }
                }
            });
        }, observerOptions);

        // Observe all sections
        for (let i = 1; i <= 13; i++) {
            const section = document.getElementById(`section${i}`);
            if (section) {
                observer.observe(section);
            }
        }
    }

    /**
     * Preload first 3 components for smooth initial scroll
     */
    async function preloadInitialComponents() {
        // Load first 3 components in parallel after content shows
        await Promise.all([
            loadComponent('battery'),
            loadComponent('controler'),
            loadComponent('motor')
        ]);
    }

    /**
     * Main initialization function
     */
    async function init() {
        initElements();
        
        // Fast initial load (< 1 second)
        await fastInitialLoad();
        
        // Show content immediately
        showContent();
        
        // Setup lazy loading for components
        setupLazyLoading();
        
        // Background tasks (non-blocking)
        requestIdleCallback(() => {
            loadRemainingScooterFrames();
            preloadInitialComponents();
        }, { timeout: 2000 });
    }

    // Polyfill for requestIdleCallback
    window.requestIdleCallback = window.requestIdleCallback || function(cb) {
        return setTimeout(cb, 1);
    };

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Export for external use
    window.RivotPerformanceLoader = {
        loadComponent,
        getLoadedComponents: () => state.loadedComponents,
        isComponentLoaded: (folder) => state.loadedComponents.has(folder)
    };
})();
