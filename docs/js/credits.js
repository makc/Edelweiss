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

    const creditsCamera = new THREE.PerspectiveCamera( 60, window.innerWidth/window.innerHeight, 0.01, 25 );
    creditsCamera.position.set( -1, 2, -3 );
    creditsCamera.lookAt( 0, 0, 0 );

    creditsScene.add( boat );
    boat.position.setScalar( 0 );
    boat.rotation.set( 0, -Math.PI / 2, Math.PI / 2 );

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
    armature.rotation.set( 0, 0.5, -Math.PI/2 );

    hero.position.set( 0.81, 0, 0.4 );
    hero.rotation.set( 0, 0, 0 );

    const creditsLoop = function() {



        renderer.render( creditsScene, creditsCamera );

        requestAnimationFrame( creditsLoop );
    };

    creditsLoop();
};