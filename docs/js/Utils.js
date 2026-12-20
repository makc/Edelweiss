
function Utils() {

    // This function takes any number,
    // and returns a angle value in the range -PI to PI.
    function toPiRange( rad ) {

        rad = rad % (Math.PI * 2) ;

        if ( rad > Math.PI || rad < -Math.PI ) {

            return ( ( - Math.PI ) - ( Math.PI - Math.abs(rad) ) ) * Math.sign( rad ) ;
        
        } else {

            return rad ;

        };

    };

    // This is a linear interpolation able to interpolate two Euler angles,
    // which values loop from -PI to PI.
    function lerpAngles( vStart, vEnd, t ) {

        // Check if there is a problem of lerp going above PI or bellow -PI
        if ( Math.abs( vStart - vEnd ) > Math.PI / 2 ) {
            
            // The smallest value is added 2 * PI to do the lerp,
            // then reduced to PI range.
            if ( vStart < vEnd ) {

                return toPiRange( lerp( vStart + (Math.PI * 2), vEnd, t ) );

            } else {

                return toPiRange( lerp( vStart, vEnd + (Math.PI * 2), t ) );

            };
        
        };

        return lerp( vStart, vEnd, t );

    };

    // Linear interpolation function
    // It return the value between vStart and vEnd pointed by
    // the floating point t.
    // t = 0 ==> return vStart
    // t = 1 ==> return vEnd
    function lerp( vStart, vEnd, t ) {

        return ( ( vEnd - vStart ) * t ) + vStart ;

    };

    // Returns the value between 0 and 1 representing
    // the interpolant point between vStart and vEnd on v.
    function interp( vStart, v, vEnd ) {
        return ( v - vStart ) / ( vEnd - vStart );
    };

    // Get the minimal difference (delta) between two radians
    // ex : -2.5 <--> 2.5 ? => 1.28
    function minDiffRadians( rad1, rad2 ) {
        return Math.atan2( Math.sin( rad1 - rad2), Math.cos( rad1 - rad2) );
    };

    // returns squared distance between two vectors
    function distanceVecsSquared( vec1, vec2 ) {

        const dx = vec1.x - vec2.x;
        const dy = vec1.y - vec2.y;
        const dz = vec1.z - vec2.z;

        return dx * dx + dy * dy + dz * dz;

    };

    function vecEquals( vec1, vec2 ) {

        return (

            vec1.x == vec2.x &&
            vec1.y == vec2.y &&
            vec1.z == vec2.z

        ) || (

            distanceVecsSquared( vec1, vec2 ) < 1e-7

        );

    };

    /* MAKC */

    // This function returns placeholder display name from https://www.youtube.com/watch?v=gzBZFArR4mc list.

    const names = [
        'DragonKiller75', 'DragonDeesNuts', 'Sug_Madic',
        'Phil_Mcrackin', 'Ice_Wallow_Come', 'Come_Stayin', 'Pen15'
    ];

    var nameIndex = Math.floor( names.length * Math.random() );

    function randomDisplayName() {

        return names[ nameIndex++ % names.length ];

    };

    // This function returns short random string.

    const bytes = new Uint8Array( 15 );

    function randomString() {

        crypto.getRandomValues( bytes );

        return Array.prototype.map.call( bytes, function (x) {

            return x.toString( 36 )

        } ).join( '' ).substr( 0, 15 );

    };

    // This function returns certain numeric hash of the string (we want the
    // result % 4 to be evenly distributed when passed randomString output).

    function stringHash( s ) {

        return s.charCodeAt( 0 ) + s.charCodeAt( 1 );

    };

    // Adapt camera's field of view to the screen dimensions
    // base = 135 sets fov to 90 degrees at width / height = 2 / 3

    function calculateCameraFov ( width, height, base = 135, min = 60, max = 110 ) {
        return Math.min( max, Math.max( min, base * height / width ) );
    };

    // Orbiting particles shared by the dash charge and the bonuses.

    var particleGeometry = new THREE.SphereBufferGeometry( 0.03, 4, 3 );

    function makeParticles( parent, options ) {

        var container = options.container;

        if(!container ) {

            container = new THREE.Group();
            container.visible = !!options.visible;
            parent.add( container );

        };

        var particles = [];

        for ( var i = 0, n = options.count ?? 20; i < n; i++ ) {

            var mesh = new THREE.Mesh( particleGeometry, options.material );
            var pivot = new THREE.Group();
            var rotationSpeed = ( Math.random() * 0.1 ) + 0.02;
            pivot.rotation.y = Math.random() * ( Math.PI * 2 );
            pivot.scale.setScalar( 1 / parent.scale.x );
            container.add( pivot );
            pivot.add( mesh );

            particles.push( {
                mesh, pivot, rotationSpeed
            } );

            options.init?.( mesh );

        };

        function update() {

            if ( container.visible ) {

                for ( var i = 0; i < particles.length; i++ ) {

                    particles[ i ].pivot.rotation.y += particles[ i ].rotationSpeed;

                    options.update?.( particles[ i ].mesh );

                };

            };

        };

        return {
            group: container,
            update: update
        };

    };

    // Special particles for the fire and chiral crystals only

    function makeSpecialParticles( parent, container, material ) {
        const place = function ( particle, p ) {
            particle.position.y = p;
            particle.position.x = particle.userData.q * 0.2 - 0.1 + 0.05 * Math.sin( 7 * p + particle.userData.r );
            particle.position.z = particle.userData.r * 0.2 - 0.1;
            particle.scale.setScalar(
                Math.min( 0.2, 0.5 * ( 1 - p ) )
            );
        };

        return makeParticles( parent, {
            container, count: 7, material,
            init: function ( particle ) {
                particle.userData.q = Math.random();
                particle.userData.r = Math.random();
                place( particle, Math.random() );
            },
            update: function ( particle ) {
                particle.parent.rotation.y = 0;

                particle.position.y += 0.003;
                if( particle.position.y > 1 ) {
                    particle.position.y = 0;
                };

                place( particle, particle.position.y );
            }
        });
    };

    function makeFire( group ) {
        const color = '#f90'
        const light = new THREE.PointLight( color, 1, 1 );
        light.position.y = 0.3;
        group.add( light );

        const prop = group.getObjectByName( 'Prop' );
        prop.material.vertexColors = true;
        prop.castShadow = false;


        const particleMaterial = new THREE.MeshBasicMaterial({
            color, blending: THREE.AdditiveBlending, transparent: true
        });

        const particles = makeSpecialParticles( group, group, particleMaterial );

        const centers = [
            [ 0, 0, 0 ], [ 0.2, 0, 0 ], [ -0.2, 0, 0 ]
        ];

        const fire = group.getObjectByName( 'Fire' );
        fire.geometry.scale( 1, 1, 0.5 );
        fire.castShadow = false;
        fire.receiveShadow = false;
        fire.material = new THREE.ShaderMaterial( {
            uniforms: {
                uCenter0: { get value() {
                    particles.update();

                    // get the times
                    const now = Date.now();
                    light.intensity = 0.5 * ( 1 + ( now % 100 ) / 100 );

                    for ( let i = 0; i < 3; i++ ) {
                        const t = ( (now - 100 * i ) % 300 ) / 300;
                        centers[ i ][ 1 ] = 0.8 * t - 0.2;
                    }

                    return centers[ 0 ]
                } },
                uRadius0: { value: 0.13 },

                uCenter1: { value: centers[ 1 ] },
                uRadius1: { value: 0.23 },

                uCenter2: { value: centers[ 2 ] },
                uRadius2: { value: 0.23  }
            },
            vertexShader: `
                uniform vec3 uCenter0;
                uniform float uRadius0;
                uniform vec3 uCenter1;
                uniform float uRadius1;
                uniform vec3 uCenter2;
                uniform float uRadius2;

                varying vec3 vNormal;

                vec3 push( vec3 pos, vec3 center, float radius ) {
                    vec3 d = pos - center;
                    float l = length( d );

                    vec3 dir = l > 1e-6 ? d / l : vec3( 0.0, 1.0, 0.0 );

                    float len = max( l, radius ) + 0.1 * radius * (
                        1.0 - smoothstep( radius, 1.2 * radius, l )
                    );

                    return center + dir * len;
                }

                void main() {
                    vec3 pos = position;

                    pos = push( pos, uCenter0, uRadius0 );
                    pos = push( pos, uCenter1, uRadius1 );
                    pos = push( pos, uCenter2, uRadius2 );

                    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( pos, 1.0 );
                    vNormal = normalize( normalMatrix * normal );
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;

                void main() {
                    gl_FragColor = vec4(
                        mix(
                            vec3( 0.3, 0.2, 0.0 ),
                            vec3( 0.6, 0.5, 0.0 ),
                            max( 0.0, ( vNormal.z - 0.7 ) / 0.3 )
                        ),
                        1.0
                    );
                }
            `,
            blending: THREE.AdditiveBlending, transparent: true
        });

    };

    function makeWaterfalls() {
        const material = new THREE.ShadowMaterial();

        const canFWidth = renderer.getContext().getSupportedExtensions().includes( 'OES_standard_derivatives' );
        if ( canFWidth ) {
            material.extensions = {
                derivatives: true
            };
        };

        material.onBeforeCompile = function( p ) {

            const now = Date.now();
            p.uniforms.uLoopTime = {
                get value() {
                    const elapsedSeconds = ( Date.now() - now ) / 1000;
                    return elapsedSeconds % 27.0;
                }
            };

            p.vertexShader = `
                attribute float aspect;
                varying float vAspect;
                varying vec3 vNormal;
                varying vec2 vUv;
                varying float vZ;
                ${ p.vertexShader.replace(/}\s*$/, '') }
                vAspect = aspect;
                vNormal = normal;
                vUv = uv;
                vZ = position.z;
            }`;

            p.fragmentShader = `
                varying float vAspect;
                varying vec3 vNormal;
                varying vec2 vUv;
                varying float vZ;
                uniform float uLoopTime; // JS: (elapsedSeconds % 27.0)
                const float PERIOD     = 27.0;    // keep identical to the JS value
                const float LOOP_CELLS = 225.0;   // = round(NOISE_Y / NOISE_REF_FREQ * PERIOD) = 25/3 * 27
                const float W0         = 6.2832 / PERIOD;

                float hash(vec2 p) {
                    p = fract(p * vec2(123.34, 456.21));
                    p += dot(p, p + 45.32);
                    return fract(p.x * p.y);
                }
                float noise(vec2 p, float per) {
                    vec2 i = floor(p), f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    float y0 = mod(i.y, per), y1 = mod(i.y + 1.0, per);
                    return mix(mix(hash(vec2(i.x, y0)), hash(vec2(i.x + 1.0, y0)), f.x),
                               mix(hash(vec2(i.x, y1)), hash(vec2(i.x + 1.0, y1)), f.x), f.y);
                }
                float fbm(vec2 p) {
                    float v = 0.0, a = 0.5, per = LOOP_CELLS;
                    for (int i = 0; i < 3; i++) { v += a * noise(p, per); p *= 2.0; a *= 0.5; per *= 2.0; }
                    return v / 0.875;
                }

                // Phase shift (radians) as a function of uv.x: sum of two sines.
                // Depends on x only, so it is constant for a wave-riding point.
                float xShift(float x) {
                    return 3.0 * sin(x * 6.2832 * 1.3 + 0.7)    // slow, large
                         + 1.2 * sin(x * 6.2832 * 3.7 + 2.1);   // faster, smaller
                }

                // horizontal surface shader
                float horizontal() {
                    const float FREQ  = 15.0;   // waves across the plane (higher = shorter period)
                    const float SPEED = 2.0;    // waves per second
                    const float WARP  = -15.0;  // bend: radians of static phase displacement at uv.y = 1
                    const float BREAK = 0.4;    // breakup: line width (fraction of a period) removed where noise is high; full strength everywhere
                    const float AMP   = 0.8;    // wave height vs. ramp; keep < 1 so y=0 is white, y=1 is black
                    const float DECAY = 6.0;    // how fast lines thin down in the first part (higher = faster)
                    const float FAR_W = 0.15;   // line width (fraction of a period) that far lines settle at
                    const float TAPER_START = 0.75;  // uv.y where far lines start tapering to nothing
                    const float WHITE_BASE = 0.17;   // mean height (uv.y) of the always-white strip at the start
                    const float WHITE_VAR  = 0.008;  // how much xShift (radians) moves its upper edge, in uv.y per radian
                    const float WHITE_SOFT = 0.1;   // half-width (uv.y) of the strip's soft upper edge
                    const float H_WRAP = 27.0;   // crests before the noise pattern repeats; must divide SPEED * PERIOD (= 54)

                    // Static bend (NO time term): the wave travels through a fixed distorted
                    // landscape, so lines are straight at y=0 and increasingly bent further on.
                    // (Keep WARP * max-slope of bend below 2*pi*FREQ so phase stays monotonic in y.)
                    float bend  = fbm(vec2(vUv.x * 1.6, vUv.y * 0.8)) - 0.5;
                    float phase = vUv.y * FREQ * 6.2832 + bend * WARP * vUv.y * vUv.y + xShift(vUv.x) - uLoopTime * SPEED * 6.2832;
                    float wave  = sin(phase) * 0.5 + 0.5;

                    // per-crest noise: crest index folded into 0..H_WRAP-1
                    float p  = phase / 6.2832;
                    float k  = floor(p - 0.75);              // crest boundaries sit at the wave troughs (phase = 3π/2 + 2πk)
                    float pw = p - k + mod(k, H_WRAP);       // always in 0.75 .. 28.75
                    float n  = fbm(vec2(vUv.x * 3.0, pw * 1.7));
                    n = smoothstep(0.3, 0.7, n);              // fbm clusters near 0.5; stretch to 0..1 so some spots stay intact

                    // Brightness = ramp + wave - breakup.
                    // Along any wave-riding point: wave and n are constant, while the ramp and
                    // d only move in the darkening direction => brightness never increases.
                    // Design the white line width directly, as a fraction of one period:
                    // 1 at y=0, drops fast, settles near FAR_W, then tapers to 0 at y=1.
                    // Every factor is non-increasing in y, so lines only ever thin.
                    float w0  = (FAR_W + (1.0 - FAR_W) * exp(-DECAY * vUv.y)) * (1.0 - smoothstep(TAPER_START, 1.0, vUv.y));
                    float wid = max(w0 - BREAK * n, 0.0);   // breakup eats width where n is high (constant strength in y)

                    // Threshold level that gives exactly that width for a sine (small margins
                    // keep y=0 solid white and wid=0 solid black).
                    float ramp = 0.5 - 0.5 * AMP * cos(3.14159265 * wid) - 0.02 + 0.05 * wid;
                    float v = ramp + (wave - 0.5) * AMP;

                    float fader = 1.0 - exp(-30.0*vUv.x*(1.0 - vUv.x)*(1.0 - vUv.y));
                    v *= fader * min(1.0, 4.0*vUv.y - 2.0 * abs(vUv.x - 0.5) + 1.0);

                    // Always-white strip along uv.y = 0: lift v well above the threshold inside it.
                    // Its upper edge is wavy via (1 - xShift). The lift depends on (x, y) only and
                    // never grows with y, so a wave-riding point can only lose it => no foam.
                    float whiteEdge = max(WHITE_BASE + WHITE_VAR * (1.0 - xShift(vUv.x)), 0.0) * fader;
                    float band = 1.0 - smoothstep(whiteEdge - WHITE_SOFT, whiteEdge + WHITE_SOFT, vUv.y);
                    v += 1.0 * band;

                    // 4) Hard threshold (with 1px antialiasing)
                    float w = ${ canFWidth ? 'max(fwidth(v), 1e-5)' : '1e-5' };
                    return smoothstep(0.5 - w, 0.5 + w, v);
                }

                float hash11(float n) {
                    return fract(sin(n * 12.9898 + vZ * 78.233) * 43758.5453);
                }

                // One column: signed "distance" (positive inside the white shape).
                // half-width = MIN_HW + beads + swell, and every extra term is >= 0, so the
                // column can never get thinner than MIN_HW anywhere between the top and bottom.
                float colField(float x, float y, float cx, float yTop, float amp, float freq, float ph, float tb) {
                    const float BOTTOM_SPEEDUP = 7.0;  // how many times faster pulses fall at the bottom than at the top
                    const float BEAD_HW = 0.02;  // extra half-width at the crest of a bead
                    const float MIN_HW  = 0.01;  // guaranteed minimum half-width (uv.x) of every column, top to bottom
                    const float SWELL   = 0.04;  // extra half-width the columns gain toward the bottom
                    const float TIP_EXP = 3.0;     // exponential taper rate: ~0 = straight cone; larger = column widens faster right below the tip, then flattens
                    const float TOP_SOFT = 1.0;    // how quickly the shape field falls off above a column's tip (smaller = noise specks trail further above the tip)

                    float u = 1.0 - y;                                       // distance down from the top
                    // warped distance: pulses speed up and beads stretch toward the bottom
                    float g = u - (1.0 - 1.0 / BOTTOM_SPEEDUP) * 0.5 * u * u;
                    float phase = (g * freq - tb + ph) * 6.2832;  // pulses travel downward
                    float bead  = pow(0.5 + 0.5 * sin(phase), 1.5);          // 0..1, narrower peaks
                    float hw = MIN_HW + BEAD_HW * amp * (0.5 + 0.5 * u) * bead + SWELL * u * u;
                    // pointed top: exponential taper over the column's whole height (yTop down to y = 0),
                    // normalised so it is exactly 0 at the tip and 1 at the bottom edge;
                    // above yTop the column is pushed far outside the shape so no stray line remains
                    float tt  = clamp((yTop - y) / max(yTop, 0.001), 0.0, 1.0);
                    float tip = (1.0 - exp(-TIP_EXP * tt)) / (1.0 - exp(-TIP_EXP));
                    // above yTop the field falls off gradually (TOP_SOFT) instead of being killed at once:
                    // the noise overlay can then add specks around the thin upper part and they fade out
                    // smoothly above the tip, rather than being sliced off along a flat line at yTop
                    return hw * tip - abs(x - cx) - TOP_SOFT * max(0.0, y - yTop);
                }

                // smooth max (rounded joints between shapes)
                float smax(float a, float b, float k) {
                    float h = max(k - abs(a - b), 0.0) / k;
                    return max(a, b) + h * h * k * 0.25;
                }

                // vertical surface shader
                float vertical() {
                    const float BOTTOM_SPEEDUP = 5.0;  // how many times faster pulses fall at the bottom than at the top
                    const float TOP_MIN = 0.25;   // lowest column top (uv.y)
                    const float TOP_MAX = 0.92;   // highest column top (uv.y); the tip is a point, so it can sit close to the edge
                    const float JOIN     = 0.03;   // size of the smooth fillets where shapes meet
                    const float NOISE_AMT = 0.03;  // strength of the noise overlay (0 = off); roughens edges, adds specks and holes
                    const float NOISE_X   = 15.0;  // noise cells across the width
                    const float NOISE_Y   = 25.0;  // noise cells along the flow (higher = finer detail vertically; below NOISE_X = streaks stretched along the flow)
                    const float NOISE_REF_FREQ = 3.0;  // typical bead density; noise drifts at the speed of beads with this density

                    float x = vUv.x, y = vUv.y;

                    // columns: jittered positions, with everything else drawn from vZ
                    float d = -1.0;
                    for (int i = 0; i < 5; i++) {
                        float fi = float(i);
                        float cx   = (fi + 0.5 + (hash11(fi * 4.1 + 1.0) - 0.5) * 0.7) / 5.0;
                        float amp  = mix(0.6, 1.3, hash11(fi * 4.1 + 2.0));    // how strong this column's beads are
                        float freq = mix(5.0, 9.0, hash11(fi * 4.1 + 3.0));    // bead density
                        float ph   = hash11(fi * 4.1 + 4.0);
                        // bead time in cycles: a whole number of cycles per PERIOD
                        float cyc = max(1.0, floor(vAspect * PERIOD + 0.5));
                        float tb  = uLoopTime / PERIOD * cyc;
                        // column tops: golden-ratio spread, rotated by vZ, so heights are well varied
                        float yTop = mix(TOP_MIN, TOP_MAX, fract(fi * 0.6180339 + hash11(99.0)));
                        d = smax(d, colField(x, y, cx, yTop, amp, freq, ph, tb), JOIN);
                    }

                    // wavy white base along the bottom edge: three sines drifting in different
                    // directions and speeds, so the outline keeps changing shape (not just sliding)
                    float baseH = 0.05
                                + 0.02 * sin(x * 6.2832 * 2.7 + 0.8 + vZ * 1.7 - uLoopTime * W0 * 3.0)
                                + 0.01 * sin(x * 6.2832 * 6.1 + 2.0 + vZ * 2.9 + uLoopTime * W0 * 5.0)
                                + 0.01 * sin(x * 6.2832 * 4.3 + 4.1 + vZ * 0.9 - uLoopTime * W0 * 2.0);
                    baseH *= 10.0 * x * (1.0 - x) / vAspect;
                    d = smax(d, baseH - y, JOIN);

                    // Noise overlay that follows the waves down: sampled in the same warped distance g
                    // the beads use, and scrolled at the bead speed, so it speeds up toward the bottom
                    // together with them. Added to the shape field, so it roughens edges and carves
                    // specks/holes where the shape is thin or near its border.
                    float un = 1.0 - y;
                    float gn = un - (1.0 - 1.0 / (BOTTOM_SPEEDUP * vAspect)) * 0.5 * un * un;
                    float nz = fbm(vec2(x * NOISE_X, gn * NOISE_Y * vAspect - uLoopTime / PERIOD * LOOP_CELLS));
                    d += NOISE_AMT * (nz - 0.3) / 0.7;

                    // hard threshold with ~1px antialiasing
                    float w = ${ canFWidth ? 'max(fwidth(d), 1e-5)' : '1e-5' };
                    return smoothstep(-w, w, d);
                }

                ${ p.fragmentShader.replace(/gl_FragColor.*$/s, '') }

                vec3 foam = mix(
                    vec3( 0.537, 0.945, 1.0 ) * 0.3,
                    vec3( 1.0 ),
                    getShadowMask()
                );

                if ( vNormal.y > vNormal.z ) {
                    gl_FragColor = vec4(
                        foam, horizontal()
                    );
                } else {
                    gl_FragColor = vec4(
                        foam, vertical()
                    );
                }

                #include <fog_fragment>
            }`;
        };

        return material;
    };

    function makeWaterRipples() {
        const material = new THREE.ShadowMaterial();

        const canFWidth = renderer.getContext().getSupportedExtensions().includes( 'OES_standard_derivatives' );
        if ( canFWidth ) {
            material.extensions = {
                derivatives: true
            };
        };

        material.onBeforeCompile = function( p ) {

            const now = Date.now();
            p.uniforms.uLoopTime = {
                get value() {
                    const elapsedSeconds = ( Date.now() - now ) / 1000;
                    return elapsedSeconds % 42.0;
                }
            };

            p.uniforms.uPlayerPosition = {
                value: atlas.player.position
            };

            p.vertexShader = `
                varying vec2 vUv;
                ${ p.vertexShader.replace(/}\s*$/, '') }
                vUv = uv;
            }`;

            p.fragmentShader = `
                uniform float uLoopTime;
                uniform vec3 uPlayerPosition;
                varying vec2 vUv;

                #define TAU         6.2831853
                #define WATER_DEEP  vec3(0.040, 0.230, 0.470)
                #define WATER_MID   vec3(0.075, 0.380, 0.640)

                vec2 hash2(vec2 p) {
                    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
                    q += dot(q, q.yzx + 33.33);
                    return fract((q.xx + q.yz) * q.zy);
                }

                // Gradient of one lattice corner. Gradients rotate with time (flow noise).
                float corner(vec2 cell, vec2 per, vec2 d, float a) {
                    vec2 h = hash2(mod(cell, per) + per);
                    float ang = h.x * TAU + a * (h.y < 0.5 ? -1.0 : 1.0);
                    return dot(vec2(cos(ang), sin(ang)), d);
                }

                // Periodic gradient noise, roughly -0.7..0.7. "per" must be whole numbers.
                float noise(vec2 uv, vec2 per, float a) {
                    vec2 p = uv * per;
                    vec2 i = floor(p), f = fract(p);
                    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
                    return mix(mix(corner(i,                  per, f,                  a),
                                corner(i + vec2(1.0, 0.0), per, f - vec2(1.0, 0.0), a), u.x),
                            mix(corner(i + vec2(0.0, 1.0), per, f - vec2(0.0, 1.0), a),
                                corner(i + vec2(1.0, 1.0), per, f - vec2(1.0, 1.0), a), u.x), u.y);
                }

                // Ripple profile: narrow crests, wide troughs
                float ridge(float phase) {
                    return pow(0.5 + 0.5 * sin(phase), 1.6);
                }

                float height(vec2 uv, float w) {
                    // Distortion that makes the lines wander, fork and merge
                    float warp = 4.5 * noise(uv, vec2(4.0, 6.0), w)
                            + 2.2 * noise(uv, vec2(9.0, 13.0), -w)
                            + 0.8 * noise(uv, vec2(23.0, 29.0), 2.0 * w);

                    // Main ripples
                    float amp = 0.7 + 0.8 * noise(uv, vec2(5.0, 9.0), w);
                    float h = amp * ridge(TAU * dot(uv, vec2(2.0, 17.0)) + warp - 3.0 * w);

                    // Secondary ripples crossing at a slight angle
                    float amp2 = 0.3 + 0.5 * noise(uv, vec2(7.0, 7.0), -w);
                    h += amp2 * ridge(TAU * dot(uv, vec2(-1.0, 29.0)) + 1.3 * warp - 5.0 * w);

                    // Fine chop, stretched horizontally
                    h += 0.30 * noise(uv, vec2(14.0, 34.0),  2.0 * w);
                    h += 0.14 * noise(uv, vec2(34.0, 70.0), -3.0 * w);

                    return h;
                }

                ${ p.fragmentShader.replace(/gl_FragColor.*$/s, '') }

                float w = TAU * uLoopTime;
                float e = 0.002;
                vec2 o = vec2(0.0, e);
                vec2 uv = vec2(vUv.x * 80.0, vUv.y * 180.0);
                float slope = 0.0085 * (height(uv - o, w) - height(uv + o, w)) / (2.0 * e);

                // Threshold
                float th = 0.5 - vUv.y - uPlayerPosition.z * 0.003;
                th = 0.12 + th * 100.0;

                float aa = ${ canFWidth ? 'max(fwidth(slope), 1e-5)' : '1e-5' };
                float lightOrDark = smoothstep(th - aa, th + aa, slope);

                float shade = 0.7 + 0.3 * getShadowMask();

                gl_FragColor = vec4(mix(WATER_DEEP, WATER_MID, lightOrDark) * shade, 1.0);

                #include <fog_fragment>
            }`;
        };

        return material;
    };



    return {
        makeFire,
        makeParticles,
        makeSpecialParticles,
        makeWaterfalls,
        makeWaterRipples,
        calculateCameraFov,
        randomDisplayName,
        randomString,
        stringHash,
        toPiRange,
        lerpAngles,
        minDiffRadians,
        distanceVecsSquared,
        interp,
        lerp,
        vecEquals
    };

};