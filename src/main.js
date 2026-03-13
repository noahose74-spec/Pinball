import MainScene from './scenes/MainScene.js';

const config = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        parent: 'game-container',
        width: 720,
        height: 1440
    },
    physics: {
        default: 'matter',
        matter: {
            enableSleeping: false,
            gravity: {
                y: 2
            },
            debug: false
        }
    },
    scene: [MainScene],
    backgroundColor: '#000000'
};

const game = new Phaser.Game(config);
