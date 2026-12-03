function rollCredits() {
    const boat = scene.getObjectByName( 'fishing_boat' ); // hull is mesh_1_1
    const hero = charaAnim.group.getObjectByName( 'Armature' ).parent;

    // replace atlas.player.position to avoid 509a216 hack from blocking the animation
    atlas.player.position = hero.position;

    const creditsScene = new THREE.Scene();
    creditsScene.background = mapManager.reflectionCube;

    // sun
    const directionalLight = scene.getObjectByProperty( 'type', 'DirectionalLight' );
    directionalLight.position.set( -10, 5, -10 );
    directionalLight.visible = true;
    creditsScene.add( directionalLight );

    // hemi needs to be recreated because the credits would normally be triggered from the cave
    const ambientLight = new THREE.HemisphereLight( '#FFF', '#A97', 0.6 );
    creditsScene.add( ambientLight );

    const creditsCamera = new THREE.PerspectiveCamera( 90, window.innerWidth / window.innerHeight, 0.01, 25 );
    creditsCamera.position.set( -1, 2, -3 );
    creditsCamera.lookAt( 0, 0, 0 );

    creditsScene.add( boat );
    boat.position.setScalar( 0 );
    boat.rotation.set( 0, -Math.PI / 2, Math.PI / 2 );
    // reorder so we could use Y for the boat animation
    boat.rotation.reorder( 'ZXY' );
    boat.add( hero );

    // turn all the animation off, get the clip
    // with her arms up and use it to set the pose
    const action = atlas.player.actions.glide;
    action.getMixer().stopAllAction();

    const clip = action.getClip();
    const armature = hero.getObjectByName( 'Armature' );
    const mixer = new THREE.AnimationMixer( armature );
    mixer.clipAction( clip ).play().weight = 1;
    mixer.update( 0 );
    // lean back to place both feet on the deck
    armature.rotation.set( 0, 0.5, -Math.PI / 2 );

    hero.position.set( 0.81, 0, 0.4 );
    hero.rotation.set( 0, 0, 0 );

    // set the water up
    const material = new THREE.MeshBasicMaterial({ color: '#37B' });
    creditsScene.add( new THREE.Mesh(
        new THREE.PlaneBufferGeometry( 100, 100 ).rotateX( -Math.PI / 2 ),
        material
    ) );

    const creditsLoop = function() {

        const t = Date.now();
        const a = 2 * Math.PI * ( t % 2026 ) / 2026;

        boat.rotation.y = 0.05 * ( Math.sin( a ) + 1 );
        boat.position.y = 0.1 * Math.sin( a ) - 0.5;


        renderer.render( creditsScene, creditsCamera );

        requestAnimationFrame( creditsLoop );
    };

    creditsLoop();

    window.addEventListener( 'resize', function() {

        creditsCamera.aspect = window.innerWidth / window.innerHeight;
        creditsCamera.fov = ( window.innerHeight > window.innerWidth ) ? 110 : 90;
        creditsCamera.updateProjectionMatrix();
        renderer.setSize( window.innerWidth, window.innerHeight );

    } );

};