export default class MainScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MainScene' });
        this.energy = 10;
        this.gems = 0;
        this.stars = 0;
        this.score = 0;
        this.fever = false;
        this.gameStarted = false;
        this.timeElapsed = 0;
        this.timeLimit = 50000; // 50 seconds
        this.timeUp = false;
        this.placedBlocks = []; 
        this._successShown = false;
        this._failureShown = false;
        
        // Grid setup to match exactly 8x10 from the background asset (672x864)
        this.gridSizeX = 84; 
        this.gridSizeY = 86.4;
        this.gridCols = 8;
        this.gridRows = 10;
        this.gridStartX = 24; // (720 - 672) / 2 = 24 padding
        this.gridStartY = 180;
        
        // Queue
        this.queue = [];
        this.blockTypes = ['block_square', 'block_diamond', 'block_triangle', 'block_triangle_flip', 'block_x2', 'block_x3'];
    }

    preload() {
        // Load assets
        this.load.image('energy', 'public/assets/_0010_Energy.png');
        this.load.image('dia', 'public/assets/_0009_Dia.png');
        this.load.image('star', 'public/assets/_0016_Star_Small.png');
        this.load.image('boardTile', 'public/assets/_0024_BoardTile.png');
        this.load.image('boardBg', 'public/assets/_0036_BoardBG.png');
        this.load.image('lowArea', 'public/assets/_0034_Tag_LowArea.png');
        this.load.image('lope', 'public/assets/_0035_Lope.png');
        this.load.image('treasure', 'public/assets/_0005_Icon_TreasureBox.png');
        this.load.image('btn', 'public/assets/_0031_Btn01.png');
        this.load.image('hudBg', 'public/assets/_0017_Tag_Ellipse01.png');
        this.load.image('blockBg', 'public/assets/_0013_ProfileBox.png');
        
        this.load.image('block_x2', 'public/assets/media__1773219806540.png');
        this.load.image('block_x3', 'public/assets/media__1773219806504.png');
        this.load.image('block_square', 'public/assets/media__1773219806509.png');
        this.load.image('block_diamond', 'public/assets/media__1773219806517.png');
        this.load.image('block_triangle', 'public/assets/_0028_Btn_Merge_Meta.png');
        this.load.image('block_triangle_flip', 'public/assets/_0028_Btn_Merge_Meta.png'); // Copy for flip
        
        // Restore missing environmental assets
        this.load.image('gridBg', 'public/assets/media__1773218935212.png');
        this.load.image('gem_red', 'public/assets/media__1773218935234.png');
        
        // New Assets for refinement
        this.load.image('gridBorder', 'public/assets/_0022_MergeBG01.png');
        this.load.image('scoreBg', 'public/assets/_0011_HUD_bg.png');
        this.load.image('timerBg', 'public/assets/media__1773218935222.png');
        this.load.image('bottomPattern', 'public/assets/img_pattern_bg.png');
        this.load.image('emma', 'public/assets/_0038_Emma.png');
    }

    init() {
        // Reset state on restart
        this.energy = 10;
        this.gems = 0;
        this.stars = 0;
        this.score = 0;
        this.fever = false;
        this.gameStarted = false;
        this.timeElapsed = 0;
        this.timeLimit = 50000; 
        this.timeUp = false;
        this.placedBlocks = [];
        this._successShown = false;
        this._failureShown = false;
        this.queue = [];
    }

    create() {
        this.createBackground();
        this.createGrid();
        this.createUI();
        this.initQueue();

        // Bounds
        this.matter.world.setBounds(0, 0, 720, 1440, 50, true, true, false, true);
        
        // Input listener for placing blocks (Support BOTH Tap and Drag)
        this.input.on('pointerdown', this.handlePointerDown, this);
        this.input.on('dragstart', this.handleDragStart, this);
        this.input.on('drag', this.handleDrag, this);
        this.input.on('dragend', this.handleDragEnd, this);
        
        // Collision Events
        this.matter.world.on('collisionstart', this.handleCollision, this);

        this.createTutorial();
        this.createGhostBlock();
    }

    createGhostBlock() {
        this.ghostBlock = this.add.image(0, 0, 'block_square').setAlpha(0.5).setVisible(false).setDepth(10);
    }

    createTutorial() {
        // Center dotted line removed per user request
        
        // Pulsing text or hand (fallback if no emoji supported perfectly)
        this.tutorialText = this.add.text(360, 600, 'Place Block!', { 
            fontSize: '40px', 
            fill: '#ffffff', // Changed to white
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold', 
            stroke: '#000', 
            strokeThickness: 4 
        }).setOrigin(0.5);
        this.tweens.add({
            targets: this.tutorialText,
            scale: 1.1,
            alpha: 0.5,
            duration: 500,
            yoyo: true,
            repeat: -1
        });
    }

    startGame() {
        if(this.gameStarted) return;
        this.gameStarted = true;
        if (this.tutorialGraphics) this.tutorialGraphics.destroy();
        if (this.tutorialText) this.tutorialText.destroy();
        
        // Dropping objects timer starts now
        this.dropTimer = this.time.addEvent({
            delay: 1000,
            callback: this.dropObject,
            callbackScope: this,
            loop: true
        });
    }

    createBackground() {
        // Fill bg
        const bg = this.add.image(360, 720, 'boardBg').setDepth(-2);
        bg.setDisplaySize(720, 1440);
        
        // Adjust bg color or tint if needed
        // Initialize collections
        this.placedBlocks = [];
    }

    // Grid creation logic

    createGrid() {
        // Use the new grid background image provided by the user
        const boardW = this.gridCols * this.gridSizeX;
        const boardH = this.gridRows * this.gridSizeY;
        
        // Grid Border Image (_0022_MergeBG01)
        // This asset is often a frame, we'll center it over the grid area
        const border = this.add.image(this.gridStartX + boardW/2, this.gridStartY + boardH/2, 'gridBorder').setDepth(-1.3);
        border.setDisplaySize(boardW + 20, boardH + 20);

        // Grid Checkerboard Background
        const gridImg = this.add.image(this.gridStartX + boardW/2, this.gridStartY + boardH/2, 'gridBg').setDepth(-1.5);
        gridImg.setDisplaySize(boardW, boardH);
    }

    createUI() {
        // Top HUD - match reference image layout
        
        // Energy on left
        const energyBg = this.add.graphics();
        energyBg.fillStyle(0x1a365d, 1); // Dark blue matching bottom
        energyBg.fillRoundedRect(50, 40, 180, 40, 20); // Moved 10px down (was 30)
        energyBg.setDepth(-0.5);
        this.add.image(60, 60, 'energy').setScale(0.8); // Moved 10px down (was 50)
        this.energyText = this.add.text(140, 45, `${this.energy}`, { // Moved 10px down (was 35)
            fontSize: '28px', 
            fill: '#fff', 
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold' 
        });

        // Score Area - Top Right
        // Use _0011_HUD_bg for the score background
        const scoreBg = this.add.image(530, 60, 'scoreBg').setScale(0.8).setDepth(-0.5); // Moved 10px down (was 50)
        scoreBg.setDisplaySize(320, 60);

        // Dia/Gem Count - Adjusted for reference image
        this.add.image(415, 60, 'dia').setScale(0.7); // Moved 10px down (was 50)
        this.gemText = this.add.text(445, 43, `${this.gems}`, { // Moved 10px down (was 33)
            fontSize: '24px', 
            fill: '#333333', 
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold' 
        });
        
        // Star Count - Adjusted for reference image
        this.add.image(575, 60, 'star').setScale(0.7); // Moved 10px down (was 50)
        this.starText = this.add.text(605, 43, `${this.stars}`, { // Moved 10px down (was 33)
            fontSize: '24px', 
            fill: '#333333', 
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold' 
        });

        // Overall Score Label (Adjusted style)
        this.scoreDisplay = this.add.text(360, 120, `Score: ${this.score}/100`, { 
            fontSize: '32px', 
            fill: '#ffffff', 
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold' 
        }).setOrigin(0.5).setDepth(10);

        // Timer Display - Positioned over background image
        // First add the background image
        const timerBg = this.add.image(390, 185, 'timerBg').setDepth(9); // Moved 30px right (was 360)
        // Scale the background uniformly to preserve aspect ratio (original is 128x33)
        timerBg.setScale(1.8);

        this.timerText = this.add.text(390, 185, `Time: ${(this.timeLimit/1000).toFixed(1)}s`, {
            fontSize: '24px',
            fill: '#ffffff',
            fontFamily: 'Arial, sans-serif',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(10);


        // Bottom Area (Dark blue anchor area with pattern)
        const bottomBgColor = this.add.graphics();
        bottomBgColor.fillStyle(0x1a365d, 1);
        bottomBgColor.fillRect(0, 1200, 720, 240); // Shifted down (was 1180)
        bottomBgColor.setDepth(-1);

        // Add tiled pattern background
        const pattern = this.add.tileSprite(360, 1320, 720, 240, 'bottomPattern').setDepth(-0.9);
        pattern.setAlpha(0.3); 
        
        // Rope resting horizontally above the dark area
        const rope = this.add.image(360, 1195, 'lope').setDepth(-1); // Shifted down (was 1170)
        rope.setDisplaySize(720, 20); 
        
        // Chest overlay on left side of rope
        this.createChest();

        // Queue container - set to X=0 to handle absolute centering inside
        this.queueContainer = this.add.container(0, 1240); // Shifted down (was 1220)
    }

    initQueue() {
        for(let i=0; i<6; i++) {
            this.pushRandomBlockToQueue();
        }
        this.renderQueue();
    }

    pushRandomBlockToQueue() {
        // Multiplier blocks appear at specific energy levels (e.g., 7 energy used or 3 remaining etc.)
        // Logic: Appear at 7 energy used (3 left) or precisely when energy is 7 (3 used). 
        // User said: "action power 7 left".
        const isMultiplierTime = this.energy === 7 || (10 - this.energy) === 3; 
        
        let type;
        if(isMultiplierTime) {
            // Randomly choose between x2 and x3 for variety
            type = Math.random() > 0.5 ? 'block_x3' : 'block_x2';
            // Duplicate check: if already in queue, fallback to random
            if (this.queue.includes(type)) {
                const types = ['block_square', 'block_diamond', 'block_triangle', 'block_triangle_flip'];
                type = Phaser.Math.RND.pick(types);
            }
        } else {
            const types = ['block_square', 'block_diamond', 'block_triangle', 'block_triangle_flip'];
            type = Phaser.Math.RND.pick(types);
            
            // Reduce consecutive identical shapes to < 10%
            const lastType = this.queue[this.queue.length - 1];
            if (type === lastType) {
                if (Math.random() < 0.9) {
                    const otherTypes = types.filter(t => t !== lastType);
                    type = Phaser.Math.RND.pick(otherTypes);
                }
            }
        }
        this.queue.push(type);
    }

    renderQueue() {
        this.queueContainer.removeAll(true);
        for(let i=0; i<this.queue.length; i++) {
            let qX, qY;
            const type = this.queue[i];

            if (i === 0) {
                // Playable block: Top Center
                qX = 360; 
                qY = 40;
            } else {
                // Preview blocks: Bottom Row (5 blocks)
                // Spacing logic: center 5 blocks (idx 1-5)
                // Total width for 5 blocks with 110px spacing is 440 + approx 80 = 520
                const startX = 360 - (2 * 112); // center the row of 5
                qX = startX + (i-1) * 112;
                qY = 150;
            }
            
            const img = this.add.image(qX, qY, type).setDisplaySize(90, 90);
            const isFlipped = type === 'block_triangle_flip';
            if (isFlipped) img.setFlipX(true);
            img.setData('type', type);
            img.setData('index', i);

            // Only the first block is playable/draggable
            if (i === 0) {
                img.setInteractive({ draggable: true });
                // Scale animation for new top block
                // Use from/to for displayWidth/Height to preserve aspect ratio
                const targetSize = 90;
                img.setDisplaySize(0, 0);
                this.tweens.add({
                    targets: img,
                    displayWidth: targetSize,
                    displayHeight: targetSize,
                    duration: 300,
                    ease: 'Back.easeOut',
                    onUpdate: () => {
                        if (isFlipped) img.setFlipX(true);
                    }
                });
            } else {
                img.setAlpha(0.7).setScale(0.85); // Make previews slightly smaller/faint
            }

            this.queueContainer.add(img);
        }
    }

    handleDragStart(pointer, gameObject) {
        if (this.energy <= 0) return;
        this.startGame();
        
        const type = gameObject.getData('type');
        this.ghostBlock.setTexture(type).setVisible(true);
        this.ghostBlock.setFlipX(type === 'block_triangle_flip');
        gameObject.setAlpha(0.2); // Fade it more during drag
        this.isDragging = true;
    }

    handlePointerDown(pointer) {
        // If clicking on a block, let drag handling take over
        // But if clicking on the grid, we use Tap to Place logic for the active block
        const margin = 20;
        const inGrid = pointer.x > (24 + margin) && pointer.x < (696 - margin) &&
                       pointer.y > (180 + margin) && pointer.y < (1044 - margin);

        if (inGrid && !this.isDragging) {
            this.placeActiveBlockAt(pointer.x, pointer.y);
        }
    }

    placeActiveBlockAt(x, y) {
        if (this.energy <= 0 || this._failureShown || this._successShown) return;
        this.startGame();

        const minDistance = 70;
        const isOverlapping = this.placedBlocks.some(block => {
            const dist = Phaser.Math.Distance.Between(x, y, block.x, block.y);
            return dist < minDistance;
        });

        if (isOverlapping) {
             this.cameras.main.shake(100, 0.01);
             return;
        }

        const type = this.queue[0];
        this.energy--;
        this.energyText.setText(`${this.energy}`);
        this._createBlockAt(x, y, type);

        this.queue.shift();
        this.pushRandomBlockToQueue();
        this.renderQueue();
    }

    handleDrag(pointer, gameObject, dragX, dragY) {
        // Convert screen coordinates to world for ghost
        // Note: dragX/Y are local to container if gameObject was in container
        const worldX = pointer.x;
        const worldY = pointer.y;

        // Free placement: follow pointer without snapping
        this.ghostBlock.setPosition(worldX, worldY).setAlpha(0.8);
        // Store raw world coordinates for placement when released
        this.ghostBlock.setData('worldPos', { x: worldX, y: worldY });
        this.ghostBlock.setData('gridPos', null);
    }

    handleDragEnd(pointer, gameObject) {
        gameObject.setAlpha(1);
        this.ghostBlock.setVisible(false);
        this.isDragging = false;

        const worldPos = this.ghostBlock.getData('worldPos');
        const margin = 20;
        const inGrid = worldPos && 
                       worldPos.x > (24 + margin) && worldPos.x < (696 - margin) &&
                       worldPos.y > (180 + margin) && worldPos.y < (1044 - margin); 

        if (!inGrid) {
            if (worldPos) this.cameras.main.shake(100, 0.01);
            return;
        }

        // Overlap Prevention
        const minDistance = 70; 
// Blocks are approx 84x86, 70px is a safe overlap margin
        const isOverlapping = this.placedBlocks.some(block => {
            const dist = Phaser.Math.Distance.Between(worldPos.x, worldPos.y, block.x, block.y);
            return dist < minDistance;
        });

        if (isOverlapping) {
             // Rejection Feedback
             this.cameras.main.shake(100, 0.01);
             return;
        }

        // If all checks pass, place the block
        if (worldPos && this.energy > 0) {
            const type = gameObject.getData('type');
            
            // Remove from queue at specific index (always 0 for draggable block)
            this.queue.shift();
            this.pushRandomBlockToQueue();
            this.renderQueue();

            this.placeBlockAtFree(worldPos.x, worldPos.y, type);
        }
    }

    placeBlockAt(col, row, type) {
        this.energy--;
        this.energyText.setText(`${this.energy}`);

        const x = this.gridStartX + col * this.gridSizeX + this.gridSizeX/2;
        const y = this.gridStartY + row * this.gridSizeY + this.gridSizeY/2;
        this._createBlockAt(x, y, type);
    }

    // New helper for free placement (world coordinates)
    placeBlockAtFree(x, y, type) {
        this.energy--;
        this.energyText.setText(`${this.energy}`);
        this._createBlockAt(x, y, type);
    }

    // Shared block creation logic
    _createBlockAt(x, y, type) {
        const polyOptions = { isStatic: true, restitution: 0.8 };
        const obj = this.matter.add.image(x, y, type, null, { shape: 'rectangle', ...polyOptions });
        obj.setDisplaySize(this.gridSizeX, this.gridSizeY);
        const radius = Math.min(this.gridSizeX, this.gridSizeY) / 2;
        if (type === 'block_diamond') {
            const w = this.gridSizeX;
            const h = this.gridSizeY;
            const verts = [
                { x: 0, y: -h/2 },
                { x: w/2, y: 0 },
                { x: 0, y: h/2 },
                { x: -w/2, y: 0 }
            ];
            obj.setBody({ type: 'fromVertices', verts: verts }, polyOptions);
            obj.setDisplaySize(this.gridSizeX, this.gridSizeY); // Re-apply after setBody
        } else if (type === 'block_triangle' || type === 'block_triangle_flip') {
            const w = this.gridSizeX;
            const h = this.gridSizeY;
            const isFlipped = type === 'block_triangle_flip';
            
            // _0028_Btn_Merge_Meta.png is a blue triangle pointing to the RIGHT.
            // Vertices for a triangle pointing right: (w/2, 0), (-w/2, -h/2), (-w/2, h/2)
            // If flipped, it points to the LEFT.
            const verts = isFlipped ? [
                { x: -w/2, y: 0 },
                { x: w/2, y: -h/2 },
                { x: w/2, y: h/2 }
            ] : [
                { x: w/2, y: 0 },
                { x: -w/2, y: -h/2 },
                { x: -w/2, y: h/2 }
            ];
            
            
            obj.setBody({ type: 'fromVertices', verts: verts }, polyOptions);
            obj.setDisplaySize(this.gridSizeX, this.gridSizeY); // Re-apply after setBody
            if (isFlipped) obj.setFlipX(true);
        } else if (type === 'block_x2' || type === 'block_x3') {
            obj.body.label = type === 'block_x2' ? 'x2' : 'x3';
        }
        obj.setDepth(10); // Elevated depth to ensure it's on top of everything
        this.placedBlocks.push(obj);
    }

    createChest() {
        // Calculate safe bounds (720px width, 136px image scaled to 0.85 = ~116px)
        const chestWidth = 136 * 0.85;
        const padding = 50; // generous padding to avoid clipping and ensure margin
        const minX = chestWidth / 2 + padding;
        const maxX = 720 - (chestWidth / 2 + padding);
        
        // Avoid center (360 +/- 100)
        let chestX;
        if (Math.random() < 0.5) {
            chestX = Phaser.Math.Between(minX, 260);
        } else {
            chestX = Phaser.Math.Between(460, maxX);
        }
        const chestY = 1120; // Sitting on the rope
        
        // Visual
        if (this.chestImage) this.chestImage.destroy();
        this.chestImage = this.add.image(chestX, chestY, 'treasure').setScale(0.85).setDepth(5);
        
        // Gauge circular indicators removed per user request



        // Sensor body for chest collision
        if (this.chestSensor) this.matter.world.remove(this.chestSensor);
        this.chestSensor = this.matter.add.rectangle(chestX, chestY - 20, 100, 40, {
            isStatic: true,
            isSensor: true,
            label: 'chest'
        });
    }



    handleCollision(event) {
        const pairs = event.pairs;
        for (let i = 0; i < pairs.length; i++) {
            const bodyA = pairs[i].bodyA;
            const bodyB = pairs[i].bodyB;

            const isDropA = bodyA.label === 'gem' || bodyA.label === 'star';
            const isDropB = bodyB.label === 'gem' || bodyB.label === 'star';
            
            if (!isDropA && !isDropB) continue;

            const dropBody = isDropA ? bodyA : bodyB;
            const otherBody = isDropA ? bodyB : bodyA;

            // Robust Guard: If objects are already marked or destroyed
            if (!dropBody || !dropBody.gameObject || !dropBody.gameObject.active || dropBody.isRemoving) continue;
            if (otherBody.isRemoving) continue;

            if (otherBody.label === 'chest') {
                dropBody.isRemoving = true; // Flag immediately
                // Score!
                // Score!
                const isGem = dropBody.label === 'gem';
                this.score += (isGem ? 2 : 1);
                if (isGem) this.gems++; else this.stars++;
                
                // DEFERRED REMOVAL
                this.time.delayedCall(0, () => {
                    if (dropBody.gameObject) dropBody.gameObject.destroy();
                    if (dropBody.world) this.matter.world.remove(dropBody);
                });
                
                this.gemText.setText(`${this.gems}`);
                this.starText.setText(`${this.stars}`);
                this.scoreDisplay.setText(`Score: ${this.score}/100`);

                this.tweens.add({
                    targets: this.chestImage,
                    scaleX: 1.1, scaleY: 1.1,
                    yoyo: true, duration: 100,
                    ease: 'Quad.easeOut'
                });

                if (this.score >= 100 && !this._successShown) this._showSuccessPopup();

                if (this.score >= 100 && !this._successShown) this._showSuccessPopup();

            } else if (otherBody.label === 'x2' || otherBody.label === 'x3') {
                // Determine multiplier
                const mult = otherBody.label === 'x2' ? 2 : 3;
                
                // We must mark this body so it doesn't infinitely multiply in the same frame
                if (dropBody.hasMultiplied) continue;
                dropBody.hasMultiplied = true;

                const isStar = dropBody.label === 'star';
                const assetKey = isStar ? 'star' : 'gem_red';
                
                for(let m = 1; m < mult; m++) {
                    const newObj = this.matter.add.image(
                        dropBody.position.x + Phaser.Math.Between(-5, 5), 
                        dropBody.position.y + Phaser.Math.Between(-5, 5), 
                        assetKey
                    );
                    
                    if (isStar) {
                        newObj.setCircle(15);
                        newObj.setBounce(0.95);
                        newObj.setFriction(0.005);
                        newObj.setFrictionAir(0.01);
                    } else {
                        newObj.setScale(0.8);
                        newObj.setCircle(17);
                        newObj.setBounce(0.4);
                        newObj.setFriction(0.01);
                        newObj.setFrictionAir(0.01);
                    }
                    
                    newObj.body.label = dropBody.label;
                    newObj.body.hasMultiplied = true; // prevent immediate infinite loops
                }
            }
        }
    }

    dropObject() {
        const isStar = Math.random() > 0.5;
        // Add slight random offset to prevent perfect vertical stacking
        const startX = 360 + Phaser.Math.Between(-3, 3);
        const startY = 50;

        if (isStar) {
            const star = this.matter.add.image(startX, startY, 'star');
            star.setCircle(15);
            // Pinball bouncing is highly reactive to high restitution and low friction
            star.setBounce(0.95); 
            star.setFriction(0.005);
            star.setFrictionAir(0.01);
            star.body.label = 'star';
        } else {
            // Using the new red gem asset
            const gem = this.matter.add.image(startX, startY, 'gem_red').setScale(0.8);
            gem.setCircle(17);
            gem.setBounce(0.4); 
            gem.setFriction(0.01);
            gem.setFrictionAir(0.01);
            gem.body.label = 'gem';
        }
    }

    update(time, delta) {
        if (!this.gameStarted || this._timeUp || this._successShown || this._failureShown) return;

        // Timer and Drop Rate Logic
        this.timeElapsed += delta;
        const timeLeft = Math.max(0, (this.timeLimit - this.timeElapsed) / 1000);
        this.timerText.setText(`Time: ${timeLeft.toFixed(1)}s`);

        // Gradually speed up from 1s to 0.3s
        const progress = Math.min(1, this.timeElapsed / this.timeLimit);
        const newDelay = 1000 - (progress * 700);
        if (this.dropTimer) {
            this.dropTimer.delay = newDelay;
        }

        if (timeLeft <= 0) {
            this.timeUp = true;
            if (this.dropTimer) this.dropTimer.remove();
            if (this.score < 100) {
                this._showFailurePopup();
            }
        }

        // Fever time check
        if (this.score >= 80 && !this.fever) {
            this.fever = true;
            this.dropTimer.delay = 200; // 0.2s drop rate
            this.cameras.main.flash(500, 255, 255, 255);
        }
        
        // Remove objects out of bounds
        const bodies = this.matter.world.localWorld.bodies;
        // Collect to remove safely
        const toRemove = [];
        bodies.forEach(b => {
            // Remove immediately once they fall past the chest area (Y > 1150)
            if (b.position.y > 1150 && (b.label === 'gem' || b.label === 'star')) {
                toRemove.push(b);
            }
        });
        
        toRemove.forEach(b => {
            if (b.gameObject) b.gameObject.destroy();
            this.matter.world.remove(b);
        });

        // Failure Check (Very basic stub)
        if (this.energy === 0 && this.score < 100) {
            // Check if there are any falling gems/stars left
            const activeDrops = bodies.filter(b => b.label === 'gem' || b.label === 'star');
            if (activeDrops.length === 0 && !this._failureShown) {
                this._showFailurePopup();
            }
        }
    }
    // Success popup method
    _showSuccessPopup() {
        this._successShown = true;
        const overlay = this.add.rectangle(360, 720, 720, 1440, 0x000000, 0.7).setDepth(20);
        
        // Add Emma character behind the text
        const emma = this.add.image(360, 450, 'emma').setDepth(21).setScale(0.8);
        
        const text = this.add.text(360, 650, 'Success! Play more?', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '48px',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0.5).setDepth(22);
        const link = this.add.text(360, 730, 'Play more?', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '36px',
            fontStyle: 'bold',
            color: '#00aaff'
        }).setOrigin(0.5).setDepth(22).setInteractive({ useHandCursor: true });
        link.on('pointerdown', () => {
            window.open('https://example.com', '_blank');
        });
    }

    // Failure popup method
    _showFailurePopup() {
        this._failureShown = true;
        const overlay = this.add.rectangle(360, 720, 720, 1440, 0x000000, 0.7).setDepth(20);
        const failText = this.add.text(360, 600, 'Fail', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '48px',
            fontStyle: 'bold',
            color: '#ff4444'
        }).setOrigin(0.5).setDepth(21);
        const button = this.add.text(360, 680, 'Play again?', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '36px',
            fontStyle: 'bold',
            backgroundColor: '#222222',
            color: '#ffffff',
            padding: { x: 20, y: 10 }
        }).setOrigin(0.5).setDepth(21).setInteractive({ useHandCursor: true });
        button.on('pointerdown', () => {
            this.scene.restart();
        });
    }
}

