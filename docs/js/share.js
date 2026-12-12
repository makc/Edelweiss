function share() {

    const dataUrlToFile = function ( dataUrl, filename ) {
        const [ header, base64 ] = dataUrl.split( ',' );
        const mime = header.match( /:(.*?);/ )[ 1 ];
        const bytes = Uint8Array.from( atob( base64 ), c => c.charCodeAt( 0 ) );
        return new File( [ bytes ], filename, { type: mime } );
    };

    const downloadFile = function ( file ) {
        const url = URL.createObjectURL( file );
        const a = document.createElement( 'a' );
        a.href = url;
        a.download = file.name;
        document.body.appendChild( a );
        a.click();
        a.remove();
        setTimeout( () => URL.revokeObjectURL(url), 1000 );
    };

    renderer.render( scene, camera );

    const file = dataUrlToFile(
        renderer.domElement.toDataURL( 'image/png' ),
        'edelweiss.png'
    );

    const shareData = {
        files: [ file ],
        text: 'Having fun playing #EdelweissGame at https://makc.github.io/Edelweiss/ 🎮'
    };

    const saveAndTweet = function () {
        downloadFile( file );
        window.open(
            'https://twitter.com/intent/tweet?text='
                + encodeURIComponent( shareData.text ),
            '_blank', 'noopener,noreferrer'
        );
    };

    if ( !navigator.canShare || !navigator.canShare( shareData ) ) {

        saveAndTweet();

    } else {

        navigator.share( shareData ).catch( saveAndTweet );

    }

};