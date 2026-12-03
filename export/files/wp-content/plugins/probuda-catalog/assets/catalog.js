/* Дигитален каталог – НЧ „Пробуда“ Суворово
 * Търсене и филтри, модал с детайли, зуум/панорама (мишка + докосване).
 * Без външни зависимости.
 */
( function () {
	'use strict';

	/* ------------------------------------------------------------------ */
	/* Зуум контролер                                                      */
	/* ------------------------------------------------------------------ */

	function Zoom( root ) {
		this.root = root;
		this.img = root.querySelector( '.probuda-zoom-img' );
		this.scale = 1;
		this.fit = 1;
		this.x = 0;
		this.y = 0;
		this.pointers = new Map();
		this.startDist = 0;
		this.startScale = 1;
		this.bind();
	}

	Zoom.prototype.reset = function () {
		var r = this.root.getBoundingClientRect();
		var iw = this.img.naturalWidth || this.img.width;
		var ih = this.img.naturalHeight || this.img.height;
		if ( ! iw || ! ih || ! r.width || ! r.height ) {
			return;
		}
		this.fit = Math.min( r.width / iw, r.height / ih );
		this.scale = this.fit;
		this.x = ( r.width - iw * this.scale ) / 2;
		this.y = ( r.height - ih * this.scale ) / 2;
		this.apply();
	};

	Zoom.prototype.apply = function () {
		this.img.style.transform =
			'translate(' + this.x + 'px,' + this.y + 'px) scale(' + this.scale + ')';
		this.root.classList.toggle( 'is-zoomed', this.scale > this.fit * 1.02 );
	};

	Zoom.prototype.clamp = function () {
		var r = this.root.getBoundingClientRect();
		var w = ( this.img.naturalWidth || this.img.width ) * this.scale;
		var h = ( this.img.naturalHeight || this.img.height ) * this.scale;
		if ( w <= r.width ) {
			this.x = ( r.width - w ) / 2;
		} else {
			this.x = Math.min( 0, Math.max( r.width - w, this.x ) );
		}
		if ( h <= r.height ) {
			this.y = ( r.height - h ) / 2;
		} else {
			this.y = Math.min( 0, Math.max( r.height - h, this.y ) );
		}
	};

	Zoom.prototype.zoomAt = function ( cx, cy, factor ) {
		var r = this.root.getBoundingClientRect();
		var px = cx - r.left;
		var py = cy - r.top;
		var next = Math.max( this.fit, Math.min( this.fit * 12, this.scale * factor ) );
		var ratio = next / this.scale;
		this.x = px - ( px - this.x ) * ratio;
		this.y = py - ( py - this.y ) * ratio;
		this.scale = next;
		this.clamp();
		this.apply();
	};

	Zoom.prototype.bind = function () {
		var self = this;

		this.img.addEventListener( 'load', function () {
			self.reset();
		} );

		this.root.addEventListener(
			'wheel',
			function ( e ) {
				e.preventDefault();
				self.zoomAt( e.clientX, e.clientY, e.deltaY < 0 ? 1.18 : 1 / 1.18 );
			},
			{ passive: false }
		);

		this.root.addEventListener( 'dblclick', function ( e ) {
			if ( self.scale > self.fit * 1.02 ) {
				self.reset();
			} else {
				self.zoomAt( e.clientX, e.clientY, 3 );
			}
		} );

		this.root.addEventListener( 'pointerdown', function ( e ) {
			self.root.setPointerCapture( e.pointerId );
			self.pointers.set( e.pointerId, { x: e.clientX, y: e.clientY } );
			if ( self.pointers.size === 2 ) {
				var p = Array.from( self.pointers.values() );
				self.startDist = Math.hypot( p[0].x - p[1].x, p[0].y - p[1].y );
				self.startScale = self.scale;
			}
			self.root.classList.add( 'is-panning' );
		} );

		this.root.addEventListener( 'pointermove', function ( e ) {
			if ( ! self.pointers.has( e.pointerId ) ) {
				return;
			}
			var prev = self.pointers.get( e.pointerId );
			self.pointers.set( e.pointerId, { x: e.clientX, y: e.clientY } );

			if ( self.pointers.size === 2 && self.startDist ) {
				var p = Array.from( self.pointers.values() );
				var dist = Math.hypot( p[0].x - p[1].x, p[0].y - p[1].y );
				var mid = { x: ( p[0].x + p[1].x ) / 2, y: ( p[0].y + p[1].y ) / 2 };
				var target = ( self.startScale * dist ) / self.startDist;
				self.zoomAt( mid.x, mid.y, target / self.scale );
				return;
			}

			if ( self.pointers.size === 1 && self.scale > self.fit * 1.02 ) {
				self.x += e.clientX - prev.x;
				self.y += e.clientY - prev.y;
				self.clamp();
				self.apply();
			}
		} );

		function up( e ) {
			self.pointers.delete( e.pointerId );
			if ( self.pointers.size < 2 ) {
				self.startDist = 0;
			}
			if ( self.pointers.size === 0 ) {
				self.root.classList.remove( 'is-panning' );
			}
		}
		this.root.addEventListener( 'pointerup', up );
		this.root.addEventListener( 'pointercancel', up );

		this.root.addEventListener( 'keydown', function ( e ) {
			if ( e.key === '+' || e.key === '=' ) {
				var r = self.root.getBoundingClientRect();
				self.zoomAt( r.left + r.width / 2, r.top + r.height / 2, 1.3 );
			} else if ( e.key === '-' ) {
				var r2 = self.root.getBoundingClientRect();
				self.zoomAt( r2.left + r2.width / 2, r2.top + r2.height / 2, 1 / 1.3 );
			} else if ( e.key === '0' ) {
				self.reset();
			}
		} );

		var bar = this.root.parentElement.querySelector( '.probuda-zoom-bar' );
		if ( bar ) {
			var center = function ( f ) {
				var r = self.root.getBoundingClientRect();
				self.zoomAt( r.left + r.width / 2, r.top + r.height / 2, f );
			};
			var bIn = bar.querySelector( '.probuda-zoom-in' );
			var bOut = bar.querySelector( '.probuda-zoom-out' );
			var bReset = bar.querySelector( '.probuda-zoom-reset' );
			if ( bIn ) {
				bIn.addEventListener( 'click', function () {
					center( 1.35 );
				} );
			}
			if ( bOut ) {
				bOut.addEventListener( 'click', function () {
					center( 1 / 1.35 );
				} );
			}
			if ( bReset ) {
				bReset.addEventListener( 'click', function () {
					self.reset();
				} );
			}
		}

		window.addEventListener( 'resize', function () {
			self.reset();
		} );
	};

	// Изнесен, за да го ползва и изгледът на цял екран (loupe.js).
	window.ProbudaZoom = Zoom;

	/* ------------------------------------------------------------------ */
	/* Каталог                                                             */
	/* ------------------------------------------------------------------ */

	function initCatalog( root ) {
		var cards = Array.prototype.slice.call( root.querySelectorAll( '.probuda-card' ) );
		var modal = root.querySelector( '.probuda-modal' );
		if ( ! modal ) {
			return;
		}

		var data = cards.map( function ( c ) {
			var tag = c.querySelector( '.probuda-data' );
			try {
				return JSON.parse( tag.textContent );
			} catch ( err ) {
				return {};
			}
		} );

		var els = {
			img: modal.querySelector( '.probuda-zoom-img' ),
			zoomRoot: modal.querySelector( '.probuda-zoom' ),
			title: modal.querySelector( '.probuda-modal-title' ),
			byline: modal.querySelector( '.probuda-modal-byline' ),
			text: modal.querySelector( '.probuda-modal-text' ),
			table: modal.querySelector( '.probuda-modal-table' ),
			audio: modal.querySelector( '.probuda-modal-audio' ),
			perma: modal.querySelector( '.probuda-modal-perma' ),
			pos: modal.querySelector( '.probuda-pos' ),
			prev: modal.querySelector( '.probuda-prev' ),
			next: modal.querySelector( '.probuda-next' ),
			thumbs: modal.querySelector( '.probuda-thumbs' ),
		};

		var zoom = new Zoom( els.zoomRoot );
		var current = -1;
		var lastFocus = null;

		function visibleCards() {
			return cards.filter( function ( c ) {
				return ! c.hidden;
			} );
		}

		function show( index ) {
			if ( index < 0 || index >= data.length ) {
				return;
			}
			var d = data[ index ];
			current = index;

			els.title.textContent = d.title || '';
			if ( els.byline ) {
				els.byline.textContent = d.byline || '';
				els.byline.hidden = ! d.byline;
			}
			els.text.innerHTML = d.html || ( d.excerpt ? '<p>' + d.excerpt + '</p>' : '' );
			els.table.innerHTML = d.table || '';
			els.perma.href = d.url || '#';
			els.audio.innerHTML = d.audio
				? '<audio controls preload="none" src="' + d.audio + '"></audio>'
				: '';

			var imgs = [];
			if ( d.img ) {
				imgs.push( d.img );
			}
			( d.gallery || [] ).forEach( function ( g ) {
				imgs.push( g );
			} );

			els.thumbs.innerHTML = '';
			if ( imgs.length > 1 ) {
				imgs.forEach( function ( src, i ) {
					var t = document.createElement( 'img' );
					t.src = src;
					t.alt = '';
					t.className = i === 0 ? 'is-active' : '';
					t.addEventListener( 'click', function () {
						els.img.src = src;
						Array.prototype.forEach.call( els.thumbs.children, function ( n ) {
							n.classList.remove( 'is-active' );
						} );
						t.classList.add( 'is-active' );
					} );
					els.thumbs.appendChild( t );
				} );
			}

			els.img.src = d.img || '';
			els.img.alt = d.title || '';
			if ( els.img.complete ) {
				zoom.reset();
			}

			var vis = visibleCards();
			var vIndex = vis.indexOf( cards[ index ] );
			els.pos.textContent =
				vIndex >= 0 ? vIndex + 1 + ' / ' + vis.length : '';
			els.prev.disabled = vIndex <= 0;
			els.next.disabled = vIndex < 0 || vIndex >= vis.length - 1;

			if ( history.replaceState && d.slug ) {
				history.replaceState( null, '', '#exponat-' + d.slug );
			}
		}

		function step( dir ) {
			var vis = visibleCards();
			var vIndex = vis.indexOf( cards[ current ] );
			var target = vis[ vIndex + dir ];
			if ( target ) {
				show( parseInt( target.dataset.index, 10 ) );
			}
		}

		function open( index ) {
			lastFocus = document.activeElement;
			modal.hidden = false;
			document.body.style.overflow = 'hidden';
			show( index );
			setTimeout( function () {
				zoom.reset();
				var c = modal.querySelector( '.probuda-close' );
				if ( c ) {
					c.focus();
				}
			}, 30 );
		}

		function close() {
			modal.hidden = true;
			document.body.style.overflow = '';
			if ( history.replaceState ) {
				history.replaceState( null, '', location.pathname + location.search );
			}
			if ( lastFocus ) {
				lastFocus.focus();
			}
		}

		cards.forEach( function ( c ) {
			var btn = c.querySelector( '.probuda-card-btn' );
			if ( btn ) {
				btn.addEventListener( 'click', function () {
					open( parseInt( c.dataset.index, 10 ) );
				} );
			}
		} );

		Array.prototype.forEach.call( modal.querySelectorAll( '[data-close]' ), function ( n ) {
			n.addEventListener( 'click', close );
		} );

		els.prev.addEventListener( 'click', function () {
			step( -1 );
		} );
		els.next.addEventListener( 'click', function () {
			step( 1 );
		} );

		document.addEventListener( 'keydown', function ( e ) {
			if ( modal.hidden ) {
				return;
			}
			if ( e.key === 'Escape' ) {
				close();
			} else if ( e.key === 'ArrowLeft' ) {
				step( -1 );
			} else if ( e.key === 'ArrowRight' ) {
				step( 1 );
			}
		} );

		/* -------- търсене и филтри -------- */

		var q = root.querySelector( '.probuda-q' );
		var filters = Array.prototype.slice.call( root.querySelectorAll( '.probuda-filter' ) );
		var chipGroups = Array.prototype.slice.call( root.querySelectorAll( '.probuda-chips' ) );
		var counter = root.querySelector( '.probuda-count-n' );
		var noResult = root.querySelector( '.probuda-noresult' );

		function normalize( s ) {
			return ( s || '' ).toLowerCase().trim();
		}

		function applyFilters() {
			var term = normalize( q ? q.value : '' );
			var active = {};
			filters.forEach( function ( f ) {
				if ( f.value ) {
					active[ f.dataset.key ] = f.value;
				}
			} );
			chipGroups.forEach( function ( g ) {
				var on = g.querySelector( '.probuda-chip.is-active' );
				if ( on && on.dataset.value ) {
					active[ g.dataset.key ] = on.dataset.value;
				}
			} );

			var shown = 0;
			cards.forEach( function ( c ) {
				var ok = true;
				if ( term && c.dataset.search.indexOf( term ) === -1 ) {
					ok = false;
				}
				if ( ok && active.author && c.dataset.author !== active.author ) {
					ok = false;
				}
				[ 'region', 'technique' ].forEach( function ( key ) {
					if (
						ok &&
						active[ key ] &&
						( '|' + ( c.dataset[ key ] || '' ) + '|' ).indexOf( '|' + active[ key ] + '|' ) === -1
					) {
						ok = false;
					}
				} );
				c.hidden = ! ok;
				if ( ok ) {
					shown++;
				}
			} );

			if ( counter ) {
				counter.textContent = shown;
			}
			if ( noResult ) {
				noResult.hidden = shown !== 0;
			}
		}

		if ( q ) {
			var t = null;
			q.addEventListener( 'input', function () {
				clearTimeout( t );
				t = setTimeout( applyFilters, 120 );
			} );
		}
		filters.forEach( function ( f ) {
			f.addEventListener( 'change', applyFilters );
		} );

		chipGroups.forEach( function ( g ) {
			g.addEventListener( 'click', function ( e ) {
				var chip = e.target.closest( '.probuda-chip' );
				if ( ! chip ) {
					return;
				}
				Array.prototype.forEach.call( g.children, function ( c ) {
					c.classList.remove( 'is-active' );
				} );
				chip.classList.add( 'is-active' );
				applyFilters();
			} );
		} );

		/* -------- отваряне по адрес (?exponat=slug или #exponat-slug) -------- */

		function openFromLocation() {
			var slug = '';
			var m = location.hash.match( /^#exponat-(.+)$/ );
			if ( m ) {
				slug = decodeURIComponent( m[1] );
			} else {
				var params = new URLSearchParams( location.search );
				slug = params.get( 'exponat' ) || '';
			}
			if ( ! slug ) {
				return;
			}
			for ( var i = 0; i < cards.length; i++ ) {
				if ( cards[ i ].dataset.slug === slug ) {
					open( i );
					return;
				}
			}
		}

		openFromLocation();
		window.addEventListener( 'hashchange', function () {
			if ( modal.hidden ) {
				openFromLocation();
			}
		} );
	}

	/* ------------------------------------------------------------------ */

	function boot() {
		Array.prototype.forEach.call(
			document.querySelectorAll( '.probuda-catalog' ),
			initCatalog
		);
		Array.prototype.forEach.call(
			document.querySelectorAll( '.probuda-zoom-inline' ),
			function ( el ) {
				var z = new Zoom( el );
				if ( z.img && z.img.complete ) {
					z.reset();
				}

				// Кадрите в лентата отдолу сменят голямото изображение.
				var bar = el.parentElement.querySelector( '.probuda-thumbs' );
				if ( ! bar ) {
					return;
				}
				bar.addEventListener( 'click', function ( e ) {
					var t = e.target;
					if ( t.tagName !== 'IMG' || ! t.dataset.big ) {
						return;
					}
					Array.prototype.forEach.call( bar.children, function ( n ) {
						n.classList.remove( 'is-active' );
					} );
					t.classList.add( 'is-active' );
					z.img.src = t.dataset.big;
				} );
			}
		);
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', boot );
	} else {
		boot();
	}
} )();
