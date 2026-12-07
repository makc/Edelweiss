function rollCredits() {
    const boat = scene.getObjectByName( 'fishing_boat' );
    const hero = charaAnim.group.getObjectByName( 'Armature' ).parent;

    // replace atlas.player.position to avoid 509a216 hack from blocking the animation
    atlas.player.position = hero.position;

    const creditsScene = new THREE.Scene();
    creditsScene.background = mapManager.reflectionCube;

    // sun
    const directionalLight = scene.getObjectByProperty( 'type', 'DirectionalLight' );
    directionalLight.position.set( -10, 5, -11 );
    directionalLight.visible = true;
    creditsScene.add( directionalLight );

    // hemi needs to be recreated because the credits would normally be triggered from the cave
    const ambientLight = new THREE.HemisphereLight( '#FFF', '#A97', 0.6 );
    creditsScene.add( ambientLight );

    const creditsCamera = new THREE.PerspectiveCamera( 90, window.innerWidth / window.innerHeight, 0.2, 42 );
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
    mixer.clipAction( clip ).reset().play().weight = 1;
    mixer.update( 0 );
    // lean back to place both feet on the deck
    armature.rotation.set( 0, 0.5, -Math.PI / 2 );

    hero.position.set( 0.81, 0, 0.4 );
    hero.rotation.set( 0, 0, 0 );

    // set the water up
    const water = new THREE.Mesh(
        new THREE.PlaneBufferGeometry( 200, 200 ).rotateX( -Math.PI / 2 ),
        new THREE.MeshBasicMaterial({ color: '#37B' })
    );
    creditsScene.add( water );

    const canFWidth = renderer.getContext().getSupportedExtensions().includes( 'OES_standard_derivatives' );
    const now = Date.now(), time = { value: 0 }, waterInvModelView = { value: new THREE.Matrix4() };

    function addWaves( m ) {

        if ( canFWidth ) {
            m.extensions = {
                derivatives: true
            };
        };

        m.onBeforeCompile = function( p ) {
            p.vertexShader = `
                varying vec3 vMvPos;
                ${ p.vertexShader.replace(/}\s*$/, '') }
                vMvPos = mvPosition.xyz;
            }`;

            p.uniforms.uTime = time;
            p.uniforms.uInvModelView = waterInvModelView;

            p.uniforms.uSky = {
                value: mapManager.reflectionCube
            };

            p.fragmentShader = `
                varying vec3 vMvPos;
                uniform mat4 uInvModelView;
                uniform float uTime;
                uniform samplerCube uSky;
                // apparently matrices are set by three all the time
                uniform mat4 modelViewMatrix;
                uniform mat4 projectionMatrix;

                // based on https://www.shadertoy.com/view/7cByW1
                #define BOAT_SPEED  3.0
                #define DRAG_MULT   0.30
                #define SUN         normalize(vec3(-1.0, 0.5, -1.1))

                // palette
                #define WATER_DEEP  vec3(0.040, 0.230, 0.470)
                #define WATER_MID   vec3(0.075, 0.380, 0.640)
                #define WATER_LIGHT vec3(0.130, 0.510, 0.750)
                #define SKY_LOW     vec3(0.550, 0.780, 0.920)
                #define SKY_MID     vec3(0.300, 0.600, 0.880)
                #define SKY_HIGH    vec3(0.140, 0.400, 0.760)
                #define SUN_COL     vec3(1.000, 0.980, 0.800)
                #define FOAM_COL    vec3(1.000, 1.000, 1.000)

                // toon thresholds (dot(normal, sun) is ~0.45 on flat water)
                #define SHADE_AT    0.30        // below: shadow tone
                #define LIT_AT      0.62        // above: lit tone

                // sum of exp(sin) waves; each wave drags the sample position for the next one
                float getwaves(vec2 pos, int iterations) {
                    pos.x -= BOAT_SPEED * uTime;
                    float phase = length(pos) * 0.1;
                    float iter = 0.0, freq = 1.0, speed = 2.0, weight = 1.0, sum = 0.0, total = 0.0;
                    for (int i = 0; i < 16; i++) {
                        if (i >= iterations) break;
                        vec2 dir = vec2(sin(iter), cos(iter));
                        float x = dot(dir, pos) * freq + uTime * speed + phase;
                        float wave = exp(sin(x) - 1.0);
                        pos -= dir * wave * cos(x) * weight * DRAG_MULT;
                        sum += wave * weight;
                        total += weight;
                        weight *= 0.8;
                        freq *= 1.18;
                        speed *= 1.07;
                        iter += 1232.4;
                    }
                    return sum / total;
                }

                // ragged-edge modulation, roughly -1..1, in arm coordinates: q.x along the arm, q.y across it.
                // the pattern slides along the arm over time
                float foamNoise(vec2 q) {
                    q.x -= uTime * BOAT_SPEED;                        // shift along the arm over time
                    q *= 2.5;                                         // finer detail
                    q += 0.35 * vec2(sin(q.y * 2.3), cos(q.x * 1.9)); // warp so it isn't gridlike
                    return 0.50 * sin(q.x * 3.1 + q.y * 1.3)
                        + 0.30 * sin(q.y * 5.7 - q.x * 2.2)
                        + 0.20 * sin((q.x + q.y) * 11.0);
                }

                // one arm of the V: linear taper along the arm, triangular profile across it, with ragged noise
                float vWaveArm(vec2 p, vec2 dir, float len, float width, float ragged) {
                    float along = dot(p, dir);
                    float t = clamp(along / len, 0.0, 1.0);        // 0 at vertex, 1 at arm end
                    float d = length(p - dir * len * t);           // distance to the arm's centerline
                    vec2 q = vec2(along, dot(p, vec2(-dir.y, dir.x)));
                    float side = smoothstep(-0.02, 0.02, q.y);     // 0 = right, 1 = left
                    float w = width * mix(2.0, 1.0, side);         // right = 2 * width, left = width
                    float profile = max(0.0, 1.0 - d / w + ragged * foamNoise(q));
                    return (1.0 - t) * profile;
                }

                float vWaveFront(vec2 p) {
                    p -= vec2(-1.7, 0.0);
                    p.y = abs(p.y);
                    return vWaveArm(p, vec2(cos(0.6), sin(0.6)), 10.0, 0.5, 0.25);
                }

                float vWaveBack(vec2 p) {
                    p -= vec2(1.0, 0.0);
                    p.y = abs(p.y) - 0.25;
                    return vWaveArm(p, normalize(vec2(2.0, 0.1)), 50.0, 0.4, 0.6);
                }

                // water height
                float surfaceH(vec2 p, int iterations) {
                    return max(getwaves(p, iterations), 0.8 * vWaveFront(p) + 0.4 * vWaveBack(p));
                }

                // distance from the camera to the water surface, marched along the ray
                float raymarchwater(vec3 origin, vec3 ray) {
                    vec3 start = origin, pos = start;
                    for (int i = 0; i < 64; i++) {
                        float height = surfaceH(pos.xz, 12); //getwaves(pos.xz, 12);
                        if (height + 0.01 > pos.y) return distance(pos, origin);
                        pos += ray * (pos.y - height);
                    }
                    // intersect with y = 0
                    return -origin.y / ray.y;
                }

                // anti-aliased hard step: 0 below edge, 1 above
                float sstep(float x, float edge) {
                    float w = ${ canFWidth ? 'max(fwidth(x), 1e-5)' : '1e-5' };
                    return smoothstep(edge - w, edge + w, x);
                }

                ${ p.fragmentShader.replace(/}\s*$/, '') }

                vec3 pos = (uInvModelView * vec4(vMvPos, 1.0)).xyz;
                vec3 eye = pos - uInvModelView[3].xyz;

                if (eye.y < 0.0) {
                    vec3 ray = normalize(eye);

                    // go up by 1
                    vec3 offset = ray / ray.y;
                    vec3 origin = pos + offset;

                    float dist = raymarchwater(origin, ray);
                    vec3 hit = origin + ray * dist;

                    if (dist < length(offset)) {
                        // normal from height differences (including the V), flattened with distance
                        float H = surfaceH(hit.xz, 16);
                        vec3 N = normalize(vec3(surfaceH(hit.xz - vec2(0.01, 0.0), 16) - H, 0.01,
                            H - surfaceH(hit.xz + vec2(0.0, 0.01), 16)));
                        N = mix(N, vec3(0.0, 1.0, 0.0), 0.8 * min(1.0, sqrt(dist * 0.01) * 1.1));

                        // three-tone water lit by the sun
                        float ndl = dot(N, SUN);
                        vec3 col = mix(WATER_MID, WATER_DEEP, 1.0 - sstep(ndl, SHADE_AT));
                        col = mix(col, WATER_LIGHT, sstep(ndl, LIT_AT));

                        // white foam around the crest of the waves
                        col = mix(col, FOAM_COL, sstep(vWaveFront(hit.xz), 0.55));
                        col = mix(col, FOAM_COL, sstep(vWaveBack(hit.xz), 0.33));

                        // sky-tinted band at grazing view angles
                        col = mix(col, SKY_MID, 0.35 * (1.0 - sstep(max(0.0, dot(N, -ray)), 0.28)));

                        // sun glint
                        vec3 R = reflect(ray, N);
                        R.y = abs(R.y);
                        col = mix(col, SUN_COL, 0.85 * sstep(dot(R, SUN), 0.996));

                        // distance fog toward a flat horizon colour
                        float fog = smoothstep(0.0, 1.0, 1.0 - exp(-dist * 0.02));
                        col = mix(col, mix(WATER_MID, SKY_LOW, 0.3), fog * fog);

                        gl_FragColor = vec4(col, 1.0);
                    }

                    // try to fade into the skybox
                    vec3 skyDir = inverseTransformDirection(vMvPos, viewMatrix);
                    gl_FragColor.rgb = mix(
                        gl_FragColor.rgb,
                        textureCube(uSky, vec3(-skyDir.x, skyDir.yz)).rgb,
                        smoothstep(20.0, 40.0, min(
                            // distance to the camera plane
                            -vMvPos.z,
                            // distance to the hit
                            length(hit - uInvModelView[3].xyz)
                        ))
                    );
                }
            }`;
        };
    };

    addWaves( water.material );

    const hull = boat.getObjectByName( 'mesh_1_1' );
    const hullMaterial = hull.material.clone();
    addWaves( hullMaterial );
    hull.material = hullMaterial;

    const updateUniforms = function( t ) {

        time.value = ( t - now ) * 0.001;

        waterInvModelView.value.getInverse( water.modelViewMatrix );

    };

    const leg = new THREE.Vector3(), foot = new THREE.Vector3();

    const creditsLoop = function() {

        const t = Date.now();
        const w = window.innerWidth;
        const h = window.innerHeight;

        // boat animation
        const a = 2 * Math.PI * ( t % 2026 ) / 2026;
        boat.rotation.y = 0.05 * ( Math.sin( a ) + 1 );
        boat.position.y = 0.1 * Math.sin( a ) - 0.3;

        // camera animation
        const H = 1 - Math.exp( -0.00025 * ( t - now ) );
        const T = 20000, b = 2 * Math.PI * ( ( t - now ) % T ) / T;
        const L = 3 * Math.max( 1e-3, ( w / h - 1 ) * H );
        leg.set( -L, 0, 0 );
        leg.applyAxisAngle( THREE.Object3D.DefaultUp, b );
        foot.copy( leg );
        foot.applyAxisAngle( THREE.Object3D.DefaultUp, -Math.PI / 2 );
        foot.normalize();
        creditsCamera.position.copy( leg ).addScaledVector( foot, 3.5 );

        creditsCamera.position.y = 0.5;
        creditsCamera.lookAt( leg );
        creditsCamera.position.y += 2 * H;


        updateUniforms( t );
        renderer.render( creditsScene, creditsCamera );

        requestAnimationFrame( creditsLoop );
    };

    creditsLoop();

    window.addEventListener( 'resize', function() {

        creditsCamera.aspect = window.innerWidth / window.innerHeight;
        creditsCamera.fov =
            utils.calculateCameraFov( window.innerWidth, window.innerHeight, 111, 74, 100 );
        creditsCamera.updateProjectionMatrix();
        renderer.setSize( window.innerWidth, window.innerHeight );

    } );

    const credits = document.getElementById( 'final-credits' );
    credits.style.display = 'block';
    credits.classList.add( 'go' );
};