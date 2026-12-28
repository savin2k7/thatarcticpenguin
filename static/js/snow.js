(function() {
            const canvas = document.getElementById("snow");
            if (!canvas) return;
            const ctx = canvas.getContext("2d");
            const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
            let width, height;
            let snowflakes = [];
            let animationFrame = null;
            let running = false;
            let images = [];
            let lastColor = null;
            const snowDisabled = new URLSearchParams(location.search).has("nosnow");

        const svgTemplates = [
            // 6-pointed snowflake
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
                <path fill="{color}" d="M50,10 L55,45 L50,50 L45,45 Z M50,90 L55,55 L50,50 L45,55 Z M10,50 L45,55 L50,50 L45,45 Z M90,50 L55,55 L50,50 L55,45 Z M25,25 L45,45 L50,40 L40,30 Z M75,75 L55,55 L50,60 L60,70 Z M75,25 L55,45 L60,50 L70,40 Z M25,75 L45,55 L40,50 L30,60 Z"/>
                <circle cx="50" cy="50" r="8" fill="{color}"/>
            </svg>`,
            // 8-pointed star snowflake
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
                <g fill="{color}">
                    <rect x="47" y="5" width="6" height="90" rx="2"/>
                    <rect x="5" y="47" width="90" height="6" rx="2"/>
                    <rect x="47" y="5" width="6" height="90" rx="2" transform="rotate(45 50 50)"/>
                    <rect x="47" y="5" width="6" height="90" rx="2" transform="rotate(-45 50 50)"/>
                    <circle cx="50" cy="50" r="10" fill="{color}"/>
                </g>
            </svg>`,
            // Discord snowflake
            `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <symbol id="discord" viewBox="0 0 24 24">
                        <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/>
                    </symbol>
                </defs>
                <!-- snowflake arms -->
                <line x1="100" y1="100" x2="150" y2="100" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="100" y1="100" x2="125" y2="143.3" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="100" y1="100" x2="75" y2="143.3" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="100" y1="100" x2="50" y2="100" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="100" y1="100" x2="75" y2="56.7" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="100" y1="100" x2="125" y2="56.7" stroke="{color}" stroke-width="1.5" stroke-linecap="round"/>
                <!-- circle mask -->
                <mask id="logoMask">
                    <rect width="200" height="200" fill="white"/>
                    <circle cx="150" cy="100" r="18" fill="black"/>
                    <circle cx="125" cy="143.3" r="18" fill="black"/>
                    <circle cx="75" cy="143.3" r="18" fill="black"/>
                    <circle cx="50" cy="100" r="18" fill="black"/>
                    <circle cx="75" cy="56.7" r="18" fill="black"/>
                    <circle cx="125" cy="56.7" r="18" fill="black"/>
                </mask>
                <!-- circle behind all elements -->
                <circle cx="100" cy="100" r="50" stroke="{color}" stroke-width="1.5" fill="none" stroke-linecap="round" mask="url(#logoMask)" />
                <use href="#discord" fill="{color}" x="135" y="85" width="30" height="30" transform="rotate(90, 150, 100)"/>
                <use href="#discord" fill="{color}" x="110" y="128.3" width="30" height="30" transform="rotate(150, 125, 143.3)"/>
                <use href="#discord" fill="{color}" x="60" y="128.3" width="30" height="30" transform="rotate(210, 75, 143.3)"/>
                <use href="#discord" fill="{color}" x="35" y="85" width="30" height="30" transform="rotate(270, 50, 100)"/>
                <use href="#discord" fill="{color}" x="60" y="41.7" width="30" height="30" transform="rotate(330, 75, 56.7)"/>
                <use href="#discord" fill="{color}" x="110" y="41.7" width="30" height="30" transform="rotate(30, 125, 56.7)"/>
            </svg>`
        ];

            // Rasterize each SVG once into an offscreen bitmap and draw that every
            // frame. Drawing SVG images (esp. ones with <mask>/<use>) straight into
            // the canvas 100x per frame can produce GPU glitches such as black boxes.
            const SPRITE_PX = 48;
            function loadImages(color) {
                const token = {};
                loadImages.token = token;
                images = svgTemplates.map(template => {
                    const svgString = template.replace(/{color}/g, color);
                    const sprite = document.createElement("canvas");
                    sprite.width = sprite.height = SPRITE_PX;
                    sprite.complete = false;
                    const img = new Image();
                    img.onload = () => {
                        if (loadImages.token !== token) return;
                        const sctx = sprite.getContext("2d");
                        sctx.clearRect(0, 0, SPRITE_PX, SPRITE_PX);
                        sctx.drawImage(img, 0, 0, SPRITE_PX, SPRITE_PX);
                        sprite.complete = true;
                    };
                    img.src = "data:image/svg+xml," + encodeURIComponent(svgString);
                    return sprite;
                });
            }

            function resize() {
                width = canvas.width = window.innerWidth;
                height = canvas.height = window.innerHeight;
            }

            function createSnowflakes() {
                const count = window.matchMedia("(pointer: coarse)").matches ? 12 : window.innerWidth < 768 ? 20 : 60;
                snowflakes = [];
                for (let i = 0; i < count; i++) {
                    snowflakes.push({
                        x: Math.random() * width,
                        y: Math.random() * height,
                        size: Math.random() * 12 + 8,
                        speedY: Math.random() * 1.5 + 1,
                        speedX: Math.random() * 1 - 0.5,
                        rotation: Math.random() * 360,
                        rotationSpeed: Math.random() * 2 - 1,
                        imageIndex: Math.floor(Math.random() * svgTemplates.length)
                    });
                }
            }

            // Playful burst: extra flakes that fall for a few seconds, then leave.
            function snowBurst(count = 45, duration = 4000) {
                for (let i = 0; i < count; i++) {
                    snowflakes.push({
                        x: Math.random() * width,
                        y: -20 - Math.random() * height * 0.5,
                        size: Math.random() * 12 + 8,
                        speedY: Math.random() * 3 + 3,
                        speedX: Math.random() * 1.5 - 0.75,
                        rotation: Math.random() * 360,
                        rotationSpeed: Math.random() * 4 - 2,
                        imageIndex: Math.floor(Math.random() * svgTemplates.length),
                        burst: true
                    });
                }
                // After the burst ends, these flakes keep falling and leave
                // through the bottom of the screen instead of vanishing mid-air.
                setTimeout(() => {
                    snowflakes.forEach(f => { if (f.burst) f.retire = true; });
                }, duration);
            }
            window.snowBurst = snowBurst;

            let currentThemeColor = document.documentElement.getAttribute('data-theme') === 'light'
                ? "rgba(100, 100, 100, 0.65)"
                : "rgba(255, 255, 255, 0.85)";

            const observer = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    if (mutation.attributeName === 'data-theme') {
                        const theme = document.documentElement.getAttribute('data-theme');
                        currentThemeColor = theme === 'light'
                            ? "rgba(100, 100, 100, 0.65)"
                            : "rgba(255, 255, 255, 0.85)";
                    }
                });
            });
            observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

            function draw() {
                ctx.clearRect(0, 0, width, height);
                if (currentThemeColor !== lastColor) {
                    loadImages(currentThemeColor);
                    lastColor = currentThemeColor;
                }
                for (let flake of snowflakes) {
                    if (images[flake.imageIndex] && images[flake.imageIndex].complete) {
                        ctx.save();
                        ctx.translate(flake.x, flake.y);
                        ctx.rotate(flake.rotation * Math.PI / 180);
                        ctx.drawImage(images[flake.imageIndex], -flake.size / 2, -flake.size / 2, flake.size, flake.size);
                        ctx.restore();
                    }
                }
                move();
                animationFrame = requestAnimationFrame(draw);
            }

            function move() {
                for (let flake of snowflakes) {
                    flake.y += flake.speedY;
                    flake.x += flake.speedX + Math.sin(flake.y * 0.01) * 0.4;
                    flake.rotation += flake.rotationSpeed;
                    if (flake.y > height + 20) {
                        if (flake.retire) { flake.dead = true; continue; }
                        flake.y = -20;
                        flake.x = Math.random() * width;
                        flake.size = Math.random() * 12 + 8;
                        flake.speedY = Math.random() * 1.5 + 1;
                        flake.imageIndex = Math.floor(Math.random() * svgTemplates.length);
                    }
                }
                snowflakes = snowflakes.filter(f => !f.dead);
            }

            function stopSnow() {
                running = false;
                if (animationFrame) cancelAnimationFrame(animationFrame);
                animationFrame = null;
                canvas.style.display = "none";
                ctx.clearRect(0, 0, width, height);
            }

            function startSnow() {
                if (motionQuery.matches || snowDisabled || running) return;
                canvas.style.display = "block";
                resize();
                createSnowflakes();
                running = true;
                draw();
            }

            window.addEventListener("resize", resize);
            // Diagnostic: add ?nosnow to any URL to disable the snow for that visit.
            if (motionQuery.matches || snowDisabled || document.hidden) stopSnow();
            else startSnow();

            motionQuery.addEventListener("change", () => {
                if (motionQuery.matches) stopSnow();
                else startSnow();
            });

            document.addEventListener("visibilitychange", () => {
                if (document.hidden) stopSnow();
                else startSnow();
            });
        })();
