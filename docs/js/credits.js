function rollCredits() {
    const boat = scene.getObjectByName( 'fishing_boat' );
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
        new THREE.PlaneBufferGeometry( 100, 100 ).rotateX( -Math.PI / 2 ),
        new THREE.MeshBasicMaterial({ color: '#37B' })
    );
    creditsScene.add( water );

    const canFWidth = renderer.getContext().getSupportedExtensions().includes( 'OES_standard_derivatives' );
    const now = Date.now(), time = { value: now }, waterInvModelView = { value: new THREE.Matrix4() };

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
                value: scene.background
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
                #define SUN         normalize(vec3(-1.0, 0.5, -1.0))

                // palette
                #define WATER_DEEP  vec3(0.040, 0.230, 0.470)
                #define WATER_MID   vec3(0.075, 0.380, 0.640)
                #define WATER_LIGHT vec3(0.130, 0.510, 0.750)
                #define SKY_LOW     vec3(0.550, 0.780, 0.920)
                #define SKY_MID     vec3(0.300, 0.600, 0.880)
                #define SKY_HIGH    vec3(0.140, 0.400, 0.760)
                #define SUN_COL     vec3(1.000, 0.960, 0.700)

                // toon thresholds (dot(normal, sun) is ~0.45 on flat water)
                #define SHADE_AT    0.30        // below: shadow tone
                #define LIT_AT      0.62        // above: lit tone

                // static V-shaped wave (plan view): V_PEAK at the vertex, 0 at the outer ends of both arms
                #define V_PEAK        0.8
                #define V_LEN         8.0              // length of each arm
                #define V_HALF_ANGLE  0.6              // radians, half the opening of the V
                #define V_WIDTH       0.5              // half-width of the ridge
                #define V_CENTER      vec2(-1.5, 0.0)  // vertex position on the xz plane
                #define V_CENTER2     vec2(2.2, 0.0)

                // foam on the highest part of the V
                #define FOAM_COL      vec3(1.0, 1.0, 1.0)
                #define FOAM_AT       0.55             // fraction of V_PEAK above which foam appears (lower = more foam)
                #define V_RAGGED      0.25             // how much the noise perturbs the ridge profile (height and edge)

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

                #define FOAM_FREQ     2.5

                // ragged-edge modulation, roughly -1..1, in arm coordinates: q.x along the arm, q.y across it.
                // the pattern slides along the arm over time
                float foamNoise(vec2 q) {
                    q.x -= uTime * BOAT_SPEED;                        // shift along the arm over time
                    q *= FOAM_FREQ;                                   // finer detail
                    q += 0.35 * vec2(sin(q.y * 2.3), cos(q.x * 1.9)); // warp so it isn't gridlike
                    return 0.50 * sin(q.x * 3.1 + q.y * 1.3)
                        + 0.30 * sin(q.y * 5.7 - q.x * 2.2)
                        + 0.20 * sin((q.x + q.y) * 11.0);
                }

                // one arm of the V: linear taper along the arm, triangular profile across it, with ragged noise
                float vWaveArm(vec2 p, vec2 dir) {
                    float along = dot(p, dir);
                    float t = clamp(along / V_LEN, 0.0, 1.0);        // 0 at vertex, 1 at arm end
                    float d = length(p - dir * V_LEN * t);           // distance to the arm's centerline
                    vec2 q = vec2(along, dot(p, vec2(-dir.y, dir.x)));
                    float profile = max(0.0, 1.0 - d / V_WIDTH + V_RAGGED * foamNoise(q));
                    return (1.0 - t) * profile;
                }

                float vWave(vec2 p) {
                    p -= V_CENTER;
                    p.y = abs(p.y);
                    return V_PEAK * vWaveArm(p, vec2(cos(V_HALF_ANGLE), sin(V_HALF_ANGLE)));
                }

                #define V_DIST        0.6

                float vWave2(vec2 p) {
                    p -= V_CENTER2;
                    p.y = abs(p.y) - 0.5 * V_DIST;                   // fold, then move to the right arm's centerline
                    return V_PEAK * vWaveArm(p, vec2(1.0, 0.0));
                }

                // water height without the -1 offset: procedural waves + the V
                float surfaceH(vec2 p, int iterations) {
                    return max(getwaves(p, iterations), vWave(p) + vWave2(p));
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
                        //vec3 hit = origin + ray * dist;

                        // normal from height differences (including the V), flattened with distance
                        float H = surfaceH(hit.xz, 16);
                        vec3 N = normalize(vec3(surfaceH(hit.xz - vec2(0.01, 0.0), 16) - H, 0.01,
                            H - surfaceH(hit.xz + vec2(0.0, 0.01), 16)));
                        N = mix(N, vec3(0.0, 1.0, 0.0), 0.8 * min(1.0, sqrt(dist * 0.01) * 1.1));

                        // three-tone water lit by the sun
                        float ndl = dot(N, SUN);
                        vec3 col = mix(WATER_MID, WATER_DEEP, 1.0 - sstep(ndl, SHADE_AT));
                        col = mix(col, WATER_LIGHT, sstep(ndl, LIT_AT));

                        // white foam around the crest of the V (hard toon edge, slightly broken up by the waves)
                        float crest = (vWave(hit.xz) + vWave2(hit.xz)) / V_PEAK;
                        col = mix(col, FOAM_COL, sstep(crest, FOAM_AT));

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

    const creditsLoop = function() {

        const t = Date.now();
        const a = 2 * Math.PI * ( t % 2026 ) / 2026;

        boat.rotation.y = 0.05 * ( Math.sin( a ) + 1 );
        boat.position.y = 0.1 * Math.sin( a ) - 0.3;


        time.value = ( t - now ) * 0.001;


        const b = 2 * Math.PI * (t % 5000) / 5000, r = 3.5;
        creditsCamera.position.set( Math.sin(b) * r, 2, Math.cos(b) * r );
        creditsCamera.lookAt( 0, 0, 0 );


        updateUniforms( t );
        renderer.render( creditsScene, creditsCamera );

        requestAnimationFrame( creditsLoop );
    };

    creditsLoop();

    window.addEventListener( 'resize', function() {

        creditsCamera.aspect = window.innerWidth / window.innerHeight;
        creditsCamera.fov =
            utils.calculateCameraFov( window.innerWidth, window.innerHeight, 135, 50, 140 );
        creditsCamera.updateProjectionMatrix();
        renderer.setSize( window.innerWidth, window.innerHeight );

    } );

};