
function init() {

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
        utils.calculateCameraFov( window.innerWidth, window.innerHeight ),
        window.innerWidth / window.innerHeight, 0.01, 25
    );

    // a directional light is later added on the CameraControl module,
    // since this latter will follow the camera movements
    ambientLight = new THREE.HemisphereLight();
	scene.add( ambientLight );

    //////////////
    /// RENDERER
    //////////////

    renderer = new THREE.WebGLRenderer({
        canvas: document.getElementById('world'),
        powerPreference: 'high-performance'
    });

    renderer.domElement.addEventListener( 'webglcontextlost', function() {
        location.reload();
    });

    renderer.autoClear = false;
    renderer.setPixelRatio( 2 );
    renderer.setSize( window.innerWidth, window.innerHeight );
    renderer.shadowMap.enabled = true ;

    /////////////////////
    ///   MISC
    /////////////////////

    clock = new THREE.Clock();

    var manager = new THREE.LoadingManager();

    gltfLoader = new THREE.GLTFLoader(manager);
    var dracoLoader = new THREE.DRACOLoader();

    dracoLoader.setDecoderPath( 'libs/draco/' )
    gltfLoader.setDRACOLoader( dracoLoader );

    textureLoader = new THREE.TextureLoader();
    fileLoader = new THREE.FileLoader()

    //

    userTiles.init();

    assetManager = AssetManager();

    // event handlers for multiplayer

    var updateCharacters = function( data ) {

        var animation = characterAnimations[ data.id ];

        // Handle the case when a new player is sending their data.
        // A new character will be added to the scene.
        if ( !animation ) {

            var character = assetManager.createCharacter( utils.stringHash( data.id ), data.name );
            character.model.name = data.id; // for removal
            scene.add( character.model );

            animation = CharaAnim({
                actions: character.actions,
                charaGroup: character.model,
                target: new THREE.Vector3(),
                position: character.model.position
            });

            characterAnimations[ data.id ] = animation;
        };

        animation.setPlayerState( data );
    };

    //

    var removeCharacters = function( id ) {

        var group = scene.getObjectByName( id );

        if( group ) scene.remove( group ) && assetManager.releaseCharacter( group );

        delete characterAnimations[ id ];

    };

    //

    function updateLoadingBar( percent ) {

        document.getElementById( 'start-loaded' ).style.width = percent + '%' ;

    };

    manager.onProgress = function( url, itemsLoaded, itemsTotal ) {

        //console.log( 'Started loading file: ' + url + '.\nLoaded ' + itemsLoaded + ' of ' + itemsTotal + ' files.' );
        updateLoadingBar( (itemsLoaded / itemsTotal) * 100 );

    };

    //

    manager.onLoad = function() {

        manager.onLoad = function() {};
        manager.onProgress = function() {};

        socketIO = SocketIO();
        atlas = Atlas();
        input = Input();
        stamina = Stamina();
        dynamicItems = DynamicItems();
        mapManager = MapManager();
        optimizer = Optimizer();
        gameState = GameState();
        soundMixer = SoundMixer();

        socketIO.onPlayerUpdates( updateCharacters );
        socketIO.onPlayerDisconnects( removeCharacters );

        loop();

    };

};
