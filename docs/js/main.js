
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

    if ( cameraControl ) cameraControl.adaptFOV() ;

    if ( camera ) {

        let world = document.getElementById( 'black-screen' );

        camera.aspect = world.clientWidth / world.clientHeight;
        camera.updateProjectionMatrix();

        //

        renderer.setSize( world.clientWidth, world.clientHeight );

    };
});
