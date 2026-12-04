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
    const water = new THREE.Mesh(
        new THREE.PlaneBufferGeometry( 100, 100 ).rotateX( -Math.PI / 2 ),
        new THREE.MeshBasicMaterial({ color: '#37B' })
    );
    creditsScene.add( water );

    function addWaves( m ) {
        m.extensions = {
            derivatives: true
        };
        m.onBeforeCompile = function( p ) {
            p.vertexShader = `
                varying vec3 vMvPos;
                ${ p.vertexShader.replace(/}\s*$/, '') }
                vMvPos = mvPosition.xyz;
            }`;

            const now = Date.now();

            p.uniforms.uTime = {
                get value() {
                    return ( Date.now() - now ) * 0.001
                }
            };

            const invModelView = new THREE.Matrix4();
            invModelView.getInverse( water.modelViewMatrix );
            p.uniforms.uInvModelView = {
                value: invModelView
            };

            p.fragmentShader = `
                varying vec3 vMvPos;
                uniform mat4 uInvModelView;
                uniform float uTime;
                // apparently matrices are set by three all the time
                uniform mat4 modelViewMatrix;
                uniform mat4 projectionMatrix;

                // based on https://www.shadertoy.com/view/7cByW1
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
                #define V_PEAK        0.5
                #define V_LEN         6.0              // length of each arm
                #define V_HALF_ANGLE  0.5              // radians, half the opening of the V
                #define V_WIDTH       0.6              // half-width of the ridge
                #define V_CENTER      vec2(20.0, 5.0)  // vertex position on the xz plane

                // foam on the highest part of the V
                #define FOAM_COL      vec3(1.0, 1.0, 1.0)
                #define FOAM_AT       0.55             // fraction of V_PEAK above which foam appears (lower = more foam)
                #define FOAM_RAGGED   0.18             // how much the procedural waves break up the foam edge

                // sum of exp(sin) waves; each wave drags the sample position for the next one
                float getwaves(vec2 pos, int iterations) {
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

                // one arm of the V: linear taper along the arm, triangular profile across it
                float vWaveArm(vec2 p, vec2 dir) {
                float t = clamp(dot(p, dir) / V_LEN, 0.0, 1.0);  // 0 at vertex, 1 at arm end
                float d = length(p - dir * V_LEN * t);           // distance to the arm's centerline
                return (1.0 - t) * max(0.0, 1.0 - d / V_WIDTH);
                }

                float vWave(vec2 p) {
                    p -= V_CENTER;
                    float s = sin(V_HALF_ANGLE), c = cos(V_HALF_ANGLE);
                    // arms trail toward the camera (-z); flip c to -c to open the V away instead
                    return V_PEAK * max(vWaveArm(p, vec2( s, -c)),
                                        vWaveArm(p, vec2(-s, -c)));
                }

                // water height without the -1 offset: procedural waves + the V
                float surfaceH(vec2 p, int iterations) {
                    return getwaves(p, iterations) + vWave(p);
                }

                // distance from the camera to the water surface, marched along the ray
                float raymarchwater(vec3 origin, vec3 ray) {
                    vec3 start = origin, pos = start;
                    for (int i = 0; i < 64; i++) {
                        float height = getwaves(pos.xz, 12);
                        if (height + 0.01 > pos.y) return distance(pos, origin);
                        pos += ray * (pos.y - height);
                    }
                    // intersect with y = 0
                    return -origin.y / ray.y;
                }

                // anti-aliased hard step: 0 below edge, 1 above
                float sstep(float x, float edge) {
                    float w = max(fwidth(x), 1e-5);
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
                    if (dist < length(offset)) {
                        vec3 hit = origin + ray * dist;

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
                        float crest = vWave(hit.xz) / V_PEAK + FOAM_RAGGED * (getwaves(hit.xz, 16) - 0.35);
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
                }
            }`;
        }
    };

    addWaves( water.material );

    const hull = boat.getObjectByName( 'mesh_1_1' );
    const hullMaterial = hull.material.clone();
    addWaves( hullMaterial );
    hull.material = hullMaterial;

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
        creditsCamera.fov =
            utils.calculateCameraFov( window.innerWidth, window.innerHeight, 135, 50, 140 );
        creditsCamera.updateProjectionMatrix();
        renderer.setSize( window.innerWidth, window.innerHeight );

    } );

};