
function SoundMixer() {

	var domMusic = document.getElementById('music');

	var currentMusic;
	var lastMusicSet;
	var isInAnimation;
	var musicVolume = 0 ;

	const FAST_FADE_SPEED = 0.15 ;
	const NORMAL_FADE_SPEED = 0.004 ;
	var fadeSpeed = NORMAL_FADE_SPEED ;

	const SFXURL = 'assets/sounds/sfx/' ;

	const MUSIC_URL = "assets/sounds/music/" ;

	const TRACKS_URLS = {
		AndrewOdd_Elysium: MUSIC_URL + "Andrew+Odd+-+Elysium.ogg",
		KylePreston_BrknPhoto: MUSIC_URL + "Kyle+Preston+-+Broken+Photosynthesis.ogg",
		Pixabay_Epic: MUSIC_URL + "Pixabay+-+Epic.ogg",
		Suno_FelixCave: MUSIC_URL + "Suno+-+Felix+Cave.ogg",
		SimonBainton_Hurtstone: MUSIC_URL + "Simon+Bainton+-+Hurtstone.ogg",
		SimonBainton_Tankah: MUSIC_URL + "Simon+Bainton+-+Tankah.ogg",
		StromNoir_WinterDay: MUSIC_URL + "Strom+Noir+-+Such+a+Beautiful+Winter+Day.ogg",
		TobiasHellkvist_HearYou: MUSIC_URL + "Tobias+Hellkvist+-+Where+No+One+Can+Hear+You.ogg"
	};

	const TRACKS_ORDER = [
		// mountain tracks (0-4)
		TRACKS_URLS.StromNoir_WinterDay,
		TRACKS_URLS.SimonBainton_Tankah,
		TRACKS_URLS.TobiasHellkvist_HearYou,
		TRACKS_URLS.AndrewOdd_Elysium,
		TRACKS_URLS.KylePreston_BrknPhoto,
		// cave tracks (5, 6)
		TRACKS_URLS.SimonBainton_Hurtstone,
		TRACKS_URLS.Suno_FelixCave,
		// credits track (7)
		TRACKS_URLS.Pixabay_Epic
	];

	// hold the times of each music to set it when change back to it.
	var MUSIC_TIMES = TRACKS_ORDER.map(() => 0);

	const SFX_PARAMS = {
		alcoholic: {
			volume: 0.5,
			distance: 1.5,
			maxDistance: 2.5,
			playSpeedVarying: 0.2
		},
		epic_npc_man: {
			volume: 0.4,
			distance: 1.5,
			maxDistance: 4,
			music: true,
			url: MUSIC_URL + 'Brandon+Fiechter+-+Cobblestone+Village.ogg'
		},
		faint_waves: {
			volume: 1.2,
			distance: 1,
			maxDistance: 12
		},
		cricket: {
			volume: 0.5,
			distance: 1,
			maxDistance: 15,
			playSpeedVarying: 0.1
		},
		cricket2: {
			volume: 0.55,
			distance: 1.1,
			maxDistance: 15,
			playSpeedVarying: 0.05
		},
		fly: {
			volume: 1,
			distance: 1,
			maxDistance: 4,
			playSpeedVarying: 0.1
		},
		robin: {
			volume: 0.7,
			distance: 1.3,
			maxDistance: 16
		},
		nutcracker: {
			volume: 0.6,
			distance: 1.3,
			maxDistance: 16,
			playSpeedVarying: 0.1
		},
		stream: {
			volume: 1,
			distance: 0.5,
			maxDistance: 13,
			playSpeedVarying: 0.1
		},
		waterfall: {
			volume: 1.4,
			distance: 0.4,
			maxDistance: 25
		},
		small_waterfall: {
			volume: 1.3,
			distance: 0.5,
			maxDistance: 15
		},
		gust: {
			volume: 1.3,
			distance: 1.1,
			maxDistance: 20,
			playSpeedVarying: 0.1
		}
	};

	var sfxs = [];
	var sfxCanPlay = true ;

	var sfxMusicSupressors = [/* PositionalAudio-s */] ;

	var listener;
	var audioLoader = new THREE.AudioLoader();

	//
    
    function setMusic( musicName ) {

		if ( musicName != 'track-' + currentMusic ) {

			if ( typeof currentMusic != 'undefined' ) {

				MUSIC_TIMES[ currentMusic ] = domMusic.currentTime;

			};

			let musicID = musicName.slice( -1 );
			currentMusic = musicID ;

			domMusic.src = TRACKS_ORDER[ musicID ] ;
	    	domMusic.load();
	    	domMusic.currentTime = MUSIC_TIMES[ currentMusic ];
	    	domMusic.play();

		} else {

			lastMusicSet = Date.now();

		};

	};

	//

    function start() {

    	// setMusic( 'track-0' );

    	listener = new THREE.AudioListener();
		camera.add( listener );

    	//

    	var cubesGraph = atlas.getSceneGraph().cubesGraph;

    	for ( let i of Object.keys( cubesGraph ) ) {

			if ( cubesGraph[i] ) {

				cubesGraph[i].forEach( (logicCube)=> {

					if ( logicCube.type == 'cube-anchor' ) {
						
						createSFX( logicCube.tag, logicCube.position );

					};

				});

			};

		};

    };

    //

    function createSFX( sfxName, position ) {

    	// create the PositionalAudio object (passing in the listener)
		var sound = new THREE.PositionalAudio( listener );

		// load a sound and set it as the PositionalAudio object's buffer
		var url = SFX_PARAMS[ sfxName ].url ?? SFXURL + sfxName + '.ogg';
		audioLoader.load( url, function( buffer ) {

			sound.setBuffer( buffer );

			sound.setRefDistance( SFX_PARAMS[ sfxName ].distance );
			sound.setVolume( SFX_PARAMS[ sfxName ].volume );
			sound.maxDistance = SFX_PARAMS[ sfxName ].maxDistance
			sound.setLoop( true );
			sound.sfxName = sfxName ;

			if ( SFX_PARAMS[ sfxName ].playSpeedVarying ) {
				sound.setPlaybackRate(
					( 1 - SFX_PARAMS[ sfxName ].playSpeedVarying ) -
					( Math.random() * SFX_PARAMS[ sfxName ].playSpeedVarying )
				);
			};

			sound.autoplay = true;

			sound.position.copy( position );

			scene.add( sound );

			sfxs.push( sound );

		});

		if ( SFX_PARAMS[ sfxName ].music ) {

			sfxMusicSupressors.push( sound );

		};

    };

    //

	function switchGraph( graphName ) {

		if ( graphName == 'mountain' ) {

			sfxCanPlay = true ;

		} else {

			sfxCanPlay = false ;

			setMusic( graphName == 'dev-home' ? 'track-6' : 'track-5' );

			for ( let sound of sfxs ) {

				if ( sound.isPlaying ) sound.stop();

			};

		};

	};

	//

	function update( mustCheck, delta ) {

		let speedRatio = delta / ( 1 / 60 ) ;

		// fade out
		if ( (lastMusicSet + 80 < Date.now() && sfxCanPlay) ||
			 isInAnimation ) {

			musicVolume = Math.max( 0, musicVolume - ( fadeSpeed * speedRatio ) );

		// fade in
		} else {

			musicVolume = Math.min( 1, musicVolume + ( fadeSpeed * speedRatio ) );

		};

		// check if any of sfx is suppressing the main music
		let correctedMusicVolume = musicVolume;
		for ( const sound of sfxMusicSupressors ) {

			const distance = sound.position.distanceTo( camera.position );
			if ( distance < sound.maxDistance ) {

				const suppressorVolume = THREE.Math.clamp(
					( sound.maxDistance - distance ) / ( sound.maxDistance - sound.getRefDistance() ),
					0, 1
				);

				correctedMusicVolume *= 1 - 0.8 * suppressorVolume;

			};

		};

		domMusic.volume = correctedMusicVolume;

		if ( mustCheck && sfxCanPlay ) {

			for ( let sound of sfxs ) {

				// Check that the sound emitter is in the range to be heard

				if ( sound.position.distanceTo( camera.position ) > sound.maxDistance ) {

					if ( sound.isPlaying ) sound.stop();

				} else {

					if ( !sound.isPlaying ) {

						sound.play();

					};

				};

			};

		};

	};

	//

	function animStart() {

		isInAnimation = true ;

		fadeSpeed = FAST_FADE_SPEED ;

		musicVolume = Math.max( 0, musicVolume - fadeSpeed );

		domMusic.volume = musicVolume ;
	};

	//

	function animEnd() {

		isInAnimation = false ;

		musicVolume = 0 ;

		domMusic.volume = musicVolume ;

		fadeSpeed = NORMAL_FADE_SPEED ;

	};

	//

	return {
		start,
		setMusic,
		update,
		switchGraph,
		animStart,
		animEnd
	};

};