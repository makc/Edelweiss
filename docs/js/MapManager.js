
function MapManager() {

	const LAST_CHUNK_ID = 13 ;

	// LIGHTS

	const LIGHT_BASE_INTENS = 0.58;
	const LIGHT_CAVE_INTENS = 0.30;

	const LIGHT_BASE_SHADE = 0xaa9977;
	const LIGHT_CAVE_SHADE = 0xffffff;

	// FOG

	const FOG = new THREE.FogExp2( 0xd7cbb1, 0.06 );

	scene.fog = FOG;

	// CUBEMAP

    var path = 'assets/skybox/';
    var format = '.jpg';
    var urls = [
        path + 'px' + format, path + 'nx' + format,
        path + 'py' + format, path + 'ny' + format,
        path + 'pz' + format, path + 'nz' + format
    ];

    var reflectionCube = new THREE.CubeTextureLoader().load( urls );
    reflectionCube.format = THREE.RGBFormat;

    var caveBackground = new THREE.Color( 0x251e16 );
    var caveBackgroundGrey = new THREE.Color( 0x171614 );

    scene.background = reflectionCube;

    //

	// Object that will contain a positive boolean on the index
	// corresponding to the ID of the loaded mountain map chunks,
	// and the name of the loaded caves (cave-A...)
	var record = {};

	// Can be "mountain", or "cave-A" (B,C,D,E,F,G)
	var params = {
		currentMap: "mountain"
	};

	/*
	Creation of groups that will contain the different maps.
	All these groups will be added to the scene, and
	hided/showed later on.
	*/

	var maps = {};
	addMapGroup( 'cave-A' );
	addMapGroup( 'cave-B' );
	addMapGroup( 'cave-C' );
	addMapGroup( 'cave-D' );
	addMapGroup( 'cave-E' );
	addMapGroup( 'cave-F' );
	addMapGroup( 'cave-G' );
	addMapGroup( 'dev-home' );
	addMapGroup( 'mountain' );
	maps.mountain.visible = true ;

	function addMapGroup( groupName ) {

		maps[ groupName ] = new THREE.Group();
		maps[ groupName ].name = 'map ' + groupName;
		maps[ groupName ].visible = false;
		scene.add( maps[ groupName ] );

	};

	var queue = Promise.resolve();

	var materials = {}, c32 = document.createElement( 'canvas' ); c32.height = 32;

	function requestChunk( url, mapName ) {

		return new Promise( function( resolve ) {

			if( record[ url ] ) {

				// already loaded this glb before

				resolve();

			} else {

				gltfLoader.load( url, function( glb ) {

					if ( url.includes( 'boat.glb' ) ) {

						glb.scene.traverse( function( child ) {
							if ( child.material ) {
								child.material = new THREE.MeshPhongMaterial({
									shininess: 0, specular: 0, dithering: true,
									map: child.material.map,
									side: THREE.FrontSide
								});
								child.castShadow = true;
								child.receiveShadow = true;
							};
						});

						glb.scene.position.z += 0.02;

						maps[ mapName ].add( glb.scene );

						record[ url ] = true;

						return resolve();

					};

					if ( url.includes( 'waterfalls.glb' ) ) {

						glb.scene.traverse( function( child ) {
							if ( child.material ) {
								child.material = utils.makeWaterfalls();
								child.receiveShadow = true;

								const geometry = child.geometry;

								// add an aspect ratio info
								const pos   = geometry.attributes.position;
								const index = geometry.index;
								const aspect = new Float32Array(pos.count);
								const triCount = (index ? index.count : pos.count) / 3;

								for (let t = 0; t < triCount; t++) {
									const a = index ? index.getX(3 * t)     : 3 * t;
									const b = index ? index.getX(3 * t + 1) : 3 * t + 1;
									const c = index ? index.getX(3 * t + 2) : 3 * t + 2;

									const dx = Math.max(
									Math.abs(pos.getX(a) - pos.getX(b)),
									Math.abs(pos.getX(b) - pos.getX(c)),
									Math.abs(pos.getX(c) - pos.getX(a)));
									const dy = Math.max(
									Math.abs(pos.getY(a) - pos.getY(b)),
									Math.abs(pos.getY(b) - pos.getY(c)),
									Math.abs(pos.getY(c) - pos.getY(a)));

									aspect[a] = aspect[b] = aspect[c] = dy / Math.max(dx, 1e-6);
								}

								geometry.setAttribute('aspect', new THREE.BufferAttribute(aspect, 1));
							};
						});

						glb.scene.position.y = 0.01;
						glb.scene.position.z = 0.02;

						maps[ mapName ].add( glb.scene );

						record[ url ] = true;

						return resolve();

					}

					var meshes = {};

					glb.scene.traverse( function( child ) {

						if ( child.material ) {

							// most of Felix maps use the same 32px textures
							var key;
							if( child.material.map.image.width === 32 ) {
								c32.width = 32;
								c32.getContext( '2d' ).drawImage( child.material.map.image, 0, 0 );
								key = c32.toDataURL();
							}

							child.material = materials[key] || new THREE.MeshPhongMaterial({
								shininess: 0, specular: 0, dithering: true,
								transparent: child.material.transparent,
								opacity: child.material.opacity,
								map: child.material.map,
								side: THREE.FrontSide
							});

							if( key ) {
								materials[key] = child.material;
							}

							key = child.material.uuid;
							meshes[key] = meshes[key] || []; meshes[key].push( child );

						};

					});

					glb.scene.updateMatrixWorld( true );

					var group = new THREE.Group();
					
					for( var key in meshes ) {
						var geometries = [];
						for( var i = 0, n = meshes[key].length; i < n; i++ ) {
							geometries.push( meshes[key][i].geometry.applyMatrix( meshes[key][i].matrixWorld ) );
						}

						var mesh = new THREE.Mesh(
							THREE.BufferGeometryUtils.mergeBufferGeometries( geometries ),
							meshes[key][0].material
						);

						mesh.castShadow = true;
						mesh.receiveShadow = true;

						group.add( mesh );
					}

					if( group.children.length === 1 ) {
						group = group.children[0];
					}

					const chunkNumber = url.match(/\/(\d+)\.glb/)?.[1];

					if( chunkNumber == '0' ) {

						// add large water plane with the same bounding volume as 0.glb

						const water = new THREE.Mesh(
							new THREE.PlaneBufferGeometry( 300, 300 )
								.rotateX( -Math.PI / 2 ).translate( 0, 0.45, 0 ),
							utils.makeWaterRipples()
						);
						water.receiveShadow = true;

						water.onBeforeRender = function() {
							const time = ( Date.now() % 3456 ) / 3456;
							const boat = scene.getObjectByName( 'fishing_boat' );
							boat.rotation.x = Math.PI + 0.04 * Math.sin( 2 * Math.PI * time );
						};

						const mesh = group.getObjectByProperty( 'type', 'Mesh' );
						mesh.geometry.computeBoundingBox();
						mesh.geometry.computeBoundingSphere();
						water.geometry.boundingBox = mesh.geometry.boundingBox.clone();
						water.geometry.boundingSphere = mesh.geometry.boundingSphere.clone();
				        mesh.add( water );
					}

					// draco quantization and modelling errors made seams in the models
					// ideally this is fixed in blender but I just can't be arsed /makc

					else if( ( chunkNumber == '7' ) || ( chunkNumber == '11' ) || ( chunkNumber == '13' ) ) {

						const previousMesh = maps[ mapName ]
							.getObjectByName( `file ${ chunkNumber - 1 }.glb` )
							.getObjectByProperty( 'type', 'Mesh' );

						const previousBox = new THREE.Box3().setFromObject( previousMesh );

						const a = new THREE.Vector3, b = new THREE.Vector3, threshold = 0.02;

						group.traverse( function( mesh ) {
							if( mesh.geometry ) {
								for( let i = 0, p = mesh.geometry.getAttribute( 'position' ); i < p.count; i++ ) {
									a.fromBufferAttribute( p, i );

									if( a.z > previousBox.min.z - threshold ) {

										let closestIndex = -1, closestDistance = Infinity;

										for( let j = 0, q = previousMesh.geometry.getAttribute( 'position' ); j < q.count; j++ ) {
											b.fromBufferAttribute( q, j );

											const distance = a.distanceToSquared(b);

											if( distance < closestDistance ) {
												closestDistance = distance;
												closestIndex = j;
											}
										}

										p.setZ( i, previousMesh.geometry.getAttribute( 'position' ).getZ( closestIndex ) + threshold );
									}
								}
							}
						});

					}

					group.name = url.replace( /^.*\//, 'file ' );
					
					maps[ mapName ].add( group );

					record[ url ] = true;

					resolve();

				}, null, function( e ) {

					console.error( 'Could not load ' + url, e );

					resolve();

				});

			};

		});

	};

	//

	function loadMap( mapName, resolve ) {

		if( mapName == 'mountain' ) {

			queue = queue.then( () => requestChunk( 'assets/map/boat.glb', mapName ) );
			queue = queue.then( () => requestChunk( 'assets/map/waterfalls.glb', mapName ) );

			for( let i = 0; i <= 3; i++ ) {
				queue = queue.then( () => requestChunk( 'assets/map/' + i + '.glb', mapName ) );
			}

			queue = queue.then( resolve );

			for( let i = 4; i <= LAST_CHUNK_ID; i++ ) {
				queue = queue.then( () => requestChunk( 'assets/map/' + i + '.glb', mapName ) );
			}

		} else {

			queue = queue.then( () => requestChunk( 'assets/map/' + mapName + '.glb', mapName ) );

			queue = queue.then( resolve );

		}

	};

	// Make current map disappear, and show a new map
	function switchMap( newMapName ) {

		if ( newMapName === "mountain" ) {

			scene.fog = FOG;
			scene.background = reflectionCube;
			ambientLight.intensity = LIGHT_BASE_INTENS;
			ambientLight.groundColor.setHex( LIGHT_BASE_SHADE );

		} else {

			scene.fog = undefined;
			scene.background = caveBackground;
			ambientLight.intensity = LIGHT_CAVE_INTENS;
			ambientLight.groundColor.setHex( LIGHT_CAVE_SHADE );

		};

		if ( newMapName === "cave-F" ) scene.background = caveBackgroundGrey;
		if ( newMapName === "dev-home" ) ambientLight.intensity = LIGHT_BASE_INTENS;

		return new Promise( (resolve, reject)=> {

			if ( !maps[ newMapName ] ) addMapGroup( newMapName );

			maps[ params.currentMap ].visible = false ;
			maps[ newMapName ].visible = true ;
			params.currentMap = newMapName ;

			// change lighting according to future map
			if ( newMapName == 'mountain' ) {

				cameraControl.showLight();

			} else {

				cameraControl.hideLight();

			};

			loadMap( newMapName, resolve );

		});

	};

	//

	function getFileName() {
		const origin = atlas.player.position.clone();
		origin.y += 0.1;

		const raycaster = new THREE.Raycaster();
		raycaster.set( origin, new THREE.Vector3( 0, -1, 0 ) );

		const intersects = raycaster.intersectObjects( scene.children, true );

		for( let i = 0; i < intersects.length; i++ ) {
			let object = intersects[ i ].object;
			while( object.name.indexOf( 'file ' ) < 0 ) {
				if( object.parent === scene ) {
					continue;
				}
				object = object.parent;
			}
			return object.name.substr( 5 );
		}

		return '🤷';
	};

	//

	return {
		reflectionCube,
		getFileName,
		switchMap,
		params
	};

};
