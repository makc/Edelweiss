
function GameState() {

	const domStartMenu = document.getElementById('start-menu');
    const domStartButton = document.getElementById('start-button');
    const domStartLoaded = document.getElementById( 'start-loaded' );
    const domStartBack = document.getElementById('start-background');

    const domTitleBackground = document.getElementById('title-background');

	const domStaminaBar = document.getElementById('stamina-bar');

	const domJoystickContainer = document.getElementById('joystick-container');
	const domActionButton = document.getElementById('action-button');

	const domBlackScreen = document.getElementById('black-screen');

    // will hold the sceneGraphs of the caves as well
    var sceneGraphs = {
        mountain: undefined
    };

	var params = {
		isGamePaused: true,
		isCrashing: false,
		isDying: false
	};

	var respawnPos = new THREE.Vector3();
    var gateTilePos = new THREE.Vector3();

	var enterGateTime ;
	const ENTER_GATE_DURATION = 300;

    var loadingFinished = false;

	/// EVENTS

    domStartButton.addEventListener( 'touchend', (e)=> {

        if ( loadingFinished ) {
            startGame( true );
        };

    });

    domStartButton.addEventListener( 'click', (e)=> {

        if ( loadingFinished ) {
            startGame();
        };

    });

    //

    function unlockStartButton() {

        domStartButton.style.color = "#111111" ;
        domStartLoaded.style.backgroundColor = "#111111" ;
        domStartLoaded.style.minWidth = "100%" ;
        loadingFinished = true ;

    };

	//

	fileLoader.load( 'assets/map/mountain.json', function( file ) {

        var graph = parseJSON( file );

        // Initialize atlas with the scene graph
        atlas.init( graph );

        // store this sceneGraph into the graphs object
        sceneGraphs.mountain = graph ;

        // enable start button after enough assets were loaded
        mapManager.switchMap( 'mountain' ).then( unlockStartButton );

    });

    //

    function debugLoadGraph( graphData, graphName ) {

        var sceneGraph = (typeof graphData === 'string' ) ? parseJSON( graphData ) : graphData;

        console.log( `Loaded ${ graphName } graph:`, sceneGraph );

        // at this point the game is already started so we
        // want to load the json as if it was another cave

        params.isGamePaused = true ;

        sceneGraphs[ graphName ] = sceneGraph;

        // try to place the player on the ground

        gameState.gateTilePos.setScalar( 0 );

        for ( let tilesGraphStage of sceneGraph.tilesGraph ) {

            if ( tilesGraphStage && !gameState.gateTilePos.lengthSq() ) {

                for ( let logicTile of tilesGraphStage ) {

                    if ( /ground-s/.test( logicTile.type ) ) {

                        gameState.gateTilePos.set(
                            (logicTile.points[0].x + logicTile.points[1].x) / 2,
                            (logicTile.points[0].y + logicTile.points[1].y) / 2,
                            (logicTile.points[0].z + logicTile.points[1].z) / 2
                        );

                        break;
                    };
                };
            };
        };

        atlas.switchGraph( graphName, null, function() {

            soundMixer.animEnd();

            resetPlayerPos( gameState.gateTilePos );

            controler.setSpeedUp( 0 );

            params.isCrashing = false ;
            params.isDying = false ;
            params.isGamePaused = false ;

            domBlackScreen.classList.remove( 'show-black-screen' );
            domBlackScreen.classList.add( 'hide-black-screen' );

        } );
    };

    //

    document.querySelector( '#json-load input' ).onchange = function( event ) {

        var files = event.target.files;
    
        // FileReader support
        if (FileReader && files && files.length) {

            var matches = files[0].name.match(/^(.*)\.json$/);

            var graphName = matches ? matches[1] : 'unknown';

            var fr = new FileReader();

            fr.onload = function () {

                debugLoadGraph( fr.result, graphName );

            };

            fr.readAsText(files[0]);

            files.length = 0;

            document.querySelector( '#json-load input' ).blur();
        };

    };

    /// STARTING THE GAME


	function startGame( isTouchScreen ) {

        soundMixer.start();

        domStartMenu.style.display = 'none' ;
        domTitleBackground.style.display = 'none' ;

        domStaminaBar.style.display = 'flex' ;

        if ( isTouchScreen ) {

        	domJoystickContainer.style.display = 'block' ;
        	domActionButton.style.display = 'inherit' ;

        	input.initJoystick();

        	document.documentElement.requestFullscreen?.();
        };

        interaction = Interaction();

        params.isGamePaused = false ;

        const gamePass = document.getElementById( 'game-pass' ).value.substr( 0, 15 );

        if ( gamePass ) {

            socketIO.joinGame(
                atlas.player.id,
                gamePass,
                document.getElementById( 'game-name' ).value.substr( 0, 15 ) || ( 'Anon ' + atlas.player.id.substr(0, 5) )
            );

        }

    };

	/////////////////////
    ///   IMPORT JSON
    /////////////////////

    var hashTable = {
        true: '$t',
        false: '$f',
        position: '$p',
        scale: '$b',
        type: '$k',
        points: '$v',
        isWall: '$w',
        isXAligned: '$i',
        'ground-basic': '$g',
        'ground-start': '$s',
        'wall-limit': '$l',
        'wall-easy': '$e',
        'wall-medium' : '$m',
        'wall-hard': '$h',
        'wall-fall': '$a',
        'wall-slip': '$c',
        'cube-inert': '$r',
        'cube-interactive': '$q',
        'cube-trigger': '$o'
    };

	function parseJSON( file ) {

        if ( file.charAt( 0 ) === '{' ) {

            let json = JSON.parse( file );

            json.tilesGraph.forEach( userTiles.addTiles );
    
            return json;

        }


        let data = lzjs.decompress( file );

        for ( let valueToReplace of Object.keys( hashTable ) ) {

            text = hashTable[ valueToReplace ]
            text = text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

            data = data.replace( new RegExp( text , 'g' ), valueToReplace );

        };

        let json = JSON.parse( data );

        json.tilesGraph.forEach( userTiles.addTiles );

        return json;
    };

    //

    document.getElementById( 'json-save' ).onclick = function( event ) {

        const compressData = !event.shiftKey;

        const curentSceneGraph = atlas.getSceneGraph();

        for( let graphName in sceneGraphs ) {

            if( sceneGraphs[ graphName ] == curentSceneGraph ) {

                let data = JSON.stringify( curentSceneGraph );

                if( compressData ) {

                    for ( let valueToReplace of Object.keys( hashTable ) ) {

                        data = data.replace( new RegExp( valueToReplace, 'g' ), hashTable[ valueToReplace ] );

                    };

                    data = lzjs.compress( data );
                }

                let link = document.createElement( 'a' );

                link.download = graphName + '.json';

                link.href = URL.createObjectURL( new File( [data], link.download, { type: 'text/plain;charset=utf-8' } ) );

                link.dispatchEvent( new MouseEvent( 'click' ) );
            }
        }
    };

    ///////////////////////
    /// GENERAL FUNCTIONS
    ///////////////////////

	// This function is called when the player fell from too high.
	// Show a black screen, wait one second, respawn, remove black screen.
	function die( options ) {

        const { crashed, silent } = options ?? {} ;

		params.isDying = true ;
		if ( crashed ) params.isCrashing = true ;

		domBlackScreen.classList.remove( 'hide-black-screen' );
		domBlackScreen.classList.add( 'show-black-screen' );

        soundMixer.animStart();

        setTimeout( function() {

            if ( atlas.getSceneGraph() != sceneGraphs.mountain ) {

                atlas.switchGraph( 'mountain', null, respawn );

            } else {

                setTimeout( respawn, 1300 );

            };

        }, 250 );

        if ( !silent ) {

            // vibrate longer when drowning 🥲

            navigator.vibrate?.( crashed ? 100 : 300 );

        };

    };

    //

	function respawn() {

        charaAnim.respawn();
        soundMixer.animEnd();

		atlas.player.position.copy( respawnPos );
		cameraControl.resetCameraPos();

		controler.setSpeedUp( 0 );

        params.isCrashing = false ;
        params.isDying = false ;

		domBlackScreen.classList.remove( 'show-black-screen' );
		domBlackScreen.classList.add( 'hide-black-screen' );

	};

    //

    function switchMapGraph( gateName ) {

    	if ( params.isGamePaused ) return ;

        params.isGamePaused = true ;

    	let graphName = getDestinationFromGate( gateName ) ;

        soundMixer.animStart();

    	domBlackScreen.classList.remove( 'hide-black-screen' );
		domBlackScreen.classList.add( 'show-black-screen' );

		enterGateTime = Date.now();

        setTimeout( ()=> {

	        if ( !sceneGraphs[ graphName ] ) {

	            load( `assets/map/${ graphName }.json` );

	            function load( url ) {

	                fileLoader.load( url, ( file )=> {

	                    var sceneGraph = parseJSON( file );

	                    sceneGraphs[ graphName ] = sceneGraph ;

	                    atlas.switchGraph( graphName, gateName );

                        soundMixer.animEnd();

	                });

	            };

	        } else {

                 userTiles.addTiles();

	             atlas.switchGraph( graphName, gateName );

                 soundMixer.animEnd();

	        };

        }, 220);

    };

    //

    function endPassGateAnim() {

    	if ( Date.now() > enterGateTime + ENTER_GATE_DURATION ) {

    		show();

    	} else {

    		setTimeout( ()=> {

    			show();

    		}, (enterGateTime + ENTER_GATE_DURATION) - Date.now() );

    	};

        function show() {

            resetPlayerPos( gateTilePos );
            gameState.params.isGamePaused = false ;

            domBlackScreen.classList.remove( 'show-black-screen' );
            domBlackScreen.classList.add( 'hide-black-screen' );

        };

    };

    //

    function resetPlayerPos( vec ) {

        atlas.player.position.copy( typeof vec != 'undefined' ? vec : respawnPos );

        cameraControl.resetCameraPos();

    };

    //

    function getDestinationFromGate( gateName ) {

    	switch( gateName ) {

            // village
    		case 'cave-0' :

    			if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

    				return 'cave-A';

    			} else {

    				return 'mountain';

    			};

            // cow field
    		case 'cave-1' :

    			if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

    				return 'cave-B';

    			} else {

    				return 'mountain';

    			};

            // dash
            case 'cave-2' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-B';

                } else {

                    return 'mountain';

                };

            // forest
            case 'cave-3' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-C';

                } else {

                    return 'mountain';

                };

            // end forest
            case 'cave-4' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-C';

                } else {

                    return 'mountain';

                };

            // checkpoint bottom cliff
            case 'cave-5' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-D';

                } else {

                    return 'mountain';

                };

            // behind pillar in the cliff
            case 'cave-6' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-D';

                } else {

                    return 'mountain';

                };

            // middle of the cliff bottom
            case 'cave-7' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-E';

                } else {

                    return 'mountain';

                };

            // middle of the cliff top (lead to other side)
            case 'cave-8' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-F';

                } else {

                    return 'mountain';

                };

            // other side cliff
            case 'cave-9' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-F';

                } else {

                    return 'mountain';

                };

            // checkpoint peak
            case 'cave-10' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'cave-E';

                } else {

                    return 'mountain';

                };

            // dev home
            case 'cave-11' :

                if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

                    return 'dev-home';

                } else {

                    return 'mountain';

                };
    			
    	};

    };

    //

    function setSavedPosition( respawnID ) {

        if ( atlas.getSceneGraph() == sceneGraphs.mountain ) {

            checkStage( Math.floor( atlas.player.position.y ) );
            checkStage( Math.floor( atlas.player.position.y ) -1 );
            checkStage( Math.floor( atlas.player.position.y ) +1 );

            function checkStage( stage ) {

                if ( !sceneGraphs.mountain.tilesGraph[ stage ] ) return ;

                sceneGraphs.mountain.tilesGraph[ stage ].forEach( (logicTile)=> {

                    if ( logicTile.tag && logicTile.tag == 'respawn-' + respawnID ) {

                        setTileAsRespawn( logicTile );

                    };

                });

            };

        } else {

            sceneGraphs.mountain.tilesGraph.forEach( ( stage )=> {

                if ( !stage ) return ;

                stage.forEach( ( logicTile )=> {

                    if ( logicTile.tag && logicTile.tag == 'respawn-' + respawnID ) {

                        setTileAsRespawn( logicTile );

                    };

                });

            });

        };

        function setTileAsRespawn( logicTile ) {

            respawnPos.set(
                (logicTile.points[0].x + logicTile.points[1].x) / 2,
                (logicTile.points[0].y + logicTile.points[1].y) / 2,
                (logicTile.points[0].z + logicTile.points[1].z) / 2
            );

        };

    };

    //

	function endGame() {

        atlas.debug( false );

        cancelAnimationFrame( loopRequest );

        soundMixer.animStart();

        domBlackScreen.classList.remove( 'hide-black-screen' );
        domBlackScreen.classList.add( 'show-black-screen' );

        // disable the keyboard
        params.isGamePaused = true;

        // the game does not need to recover from this, so just
        // remove dom elements that have active input listeners
        // and stamina bars
        [
            domActionButton,
            domJoystickContainer,
            document.getElementById('char-container'),
            document.getElementById('talk-container'),
            document.getElementById('photo-camera'),
            document.getElementById('stamina-bar')
        ].forEach( element => element.remove() );

        socketIO.stop();

        setTimeout( () => {

            domBlackScreen.classList.remove( 'show-black-screen' );
            domBlackScreen.classList.add( 'hide-black-screen' );

            soundMixer.animEnd();
            soundMixer.setMusic( 'track-7' );
            document.getElementById( 'music' ).volume = 1;

            rollCredits();

        }, 250 );
	};

    //

	return {
		die,
		params,
        sceneGraphs,
        switchMapGraph,
        resetPlayerPos,
        respawnPos,
        gateTilePos,
        endPassGateAnim,
        setSavedPosition,
        debugLoadGraph,
        endGame
	};

};
