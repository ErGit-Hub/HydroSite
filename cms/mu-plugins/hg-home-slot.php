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
		echo '<select name="' . esc_attr( HG_HOME_SLOT ) . '" style="width:100%;max-width:100%;box-sizing:border-box">';
		foreach ( HG_HOME_SLOTS as $value => $label ) {
			printf( '<option value="%d"%s>%s</option>', $value, selected( $cur, $value, false ), esc_html( $label ) );
		}
		echo '</select><p><em>На одном месте — одна новость: у прежней место снимется.</em></p>';
	}, 'post', 'side', 'high' );
} );

// Блок всегда справа: если его перетащили вниз, WordPress запоминает это для пользователя.
// Убираем его из сохранённого порядка — тогда действует место, заданное выше ('side').
add_filter( 'get_user_option_meta-box-order_post', function ( $order ) {
	if ( is_array( $order ) ) {
		foreach ( $order as $context => $ids ) {
			$order[ $context ] = implode( ',', array_diff( explode( ',', $ids ), array( 'hg_home_slot_box' ) ) );
		}
	}
	return $order;
} );

// Оформление блока под соседние панели («Рубрики», «Метки»): те же отступы и стрелка-шеврон.
// Стрелки «вверх/вниз» прячем: в блочном редакторе «вниз» уносит блок из правой колонки с глаз долой.
add_action( 'admin_head', function () {
	echo <<<'CSS'
<style>
#hg_home_slot_box .handle-order-higher,
#hg_home_slot_box .handle-order-lower { display: none !important; }
#hg_home_slot_box .postbox-header .hndle { padding: 0 16px !important; font-size: 13px !important; font-weight: 500 !important; }
#hg_home_slot_box .inside { margin: 0 !important; padding: 0 16px 16px !important; }
#hg_home_slot_box .handle-actions { margin-right: 16px !important; }
#hg_home_slot_box .handlediv { width: 24px !important; }
#hg_home_slot_box .toggle-indicator::before { content: "\f343" !important; font: normal 18px/1 dashicons !important; text-indent: 0; }
#hg_home_slot_box.closed .toggle-indicator::before { content: "\f347" !important; }
</style>
CSS;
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
