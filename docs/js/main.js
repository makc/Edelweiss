
var scene, camera, input, atlas,
    controler, clock, charaAnim,
    gltfLoader, cameraControl, stamina, interaction,
    dynamicItems, textureLoader, fileLoader, mapManager,
    socketIO, optimizer, gameState, ambientLight,
    assetManager, soundMixer, renderer ;

var characterAnimations = {};

var utils = Utils();
var easing = Easing();

//

window.addEventListener('load', ()=> {
    init();
});

window.addEventListener( 'resize', ()=> {

    if ( camera ) {

        camera.aspect = window.innerWidth / window.innerHeight;
        camera.fov = utils.calculateCameraFov( window.innerWidth, window.innerHeight );
        camera.updateProjectionMatrix();

        renderer.setSize( window.innerWidth, window.innerHeight );

    };
});
