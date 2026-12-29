<?php
/**
 * Plugin Name: HydroGeo home slot
 * Description: Поле «Место на главной» (1–5) у записей — плитки коллажа «Пресс-центр».
 *
 * Ставится в wp-content/mu-plugins/ на cms.hydrogeo.kz. Angular читает meta.hg_home_slot
 * (см. src/app/core/home-tiles.util.ts).
 */

const HG_HOME_SLOT = 'hg_home_slot';
const HG_HOME_SLOTS = array(
	0 => '— не закреплена —',
	1 => '1 — большая плитка',
	2 => '2 — слева сверху',
	3 => '3 — слева снизу (высокая)',
	4 => '4 — снизу посередине',
	5 => '5 — снизу справа',
);

add_action( 'init', function () {
	register_post_meta( 'post', HG_HOME_SLOT, array(
		'type'              => 'integer',
		'single'            => true,
		'default'           => 0,
		'show_in_rest'      => true,
		'sanitize_callback' => 'absint',
	) );
} );

add_action( 'add_meta_boxes', function () {
	add_meta_box( 'hg_home_slot_box', 'Место на главной', function ( $post ) {
		wp_nonce_field( 'hg_home_slot_save', 'hg_home_slot_nonce' );
		$cur = (int) get_post_meta( $post->ID, HG_HOME_SLOT, true );
		echo '<select name="' . esc_attr( HG_HOME_SLOT ) . '" style="width:100%">';
		foreach ( HG_HOME_SLOTS as $value => $label ) {
			printf( '<option value="%d"%s>%s</option>', $value, selected( $cur, $value, false ), esc_html( $label ) );
		}
		echo '</select><p><em>На одном месте — одна новость: у прежней место снимется.</em></p>';
	}, 'post', 'side', 'high' );
} );

add_action( 'save_post_post', function ( $post_id ) {
	if ( ! isset( $_POST['hg_home_slot_nonce'], $_POST[ HG_HOME_SLOT ] )
		|| ! wp_verify_nonce( $_POST['hg_home_slot_nonce'], 'hg_home_slot_save' )
		|| ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE )
		|| ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}
	$slot = absint( $_POST[ HG_HOME_SLOT ] );
	if ( ! isset( HG_HOME_SLOTS[ $slot ] ) ) {
		return;
	}
	update_post_meta( $post_id, HG_HOME_SLOT, $slot );

	// Черновик не должен снимать с главной уже опубликованную новость.
	if ( $slot && 'publish' === get_post_status( $post_id ) ) {
		$others = get_posts( array(
			'post_type'   => 'post',
			'post_status' => 'any',
			'numberposts' => -1,
			'fields'      => 'ids',
			'exclude'     => array( $post_id ),
			'meta_key'    => HG_HOME_SLOT,
			'meta_value'  => $slot,
		) );
		foreach ( $others as $other ) {
			delete_post_meta( $other, HG_HOME_SLOT );
		}
	}
} );

// Колонка в списке записей: видно, что сейчас на главной.
add_filter( 'manage_post_posts_columns', function ( $cols ) {
	$cols[ HG_HOME_SLOT ] = 'На главной';
	return $cols;
} );
add_action( 'manage_post_posts_custom_column', function ( $col, $post_id ) {
	if ( HG_HOME_SLOT === $col ) {
		$slot = (int) get_post_meta( $post_id, HG_HOME_SLOT, true );
		echo $slot ? $slot : '—';
	}
}, 10, 2 );
