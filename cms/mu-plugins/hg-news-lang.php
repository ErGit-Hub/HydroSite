<?php
/**
 * Plugin Name: HydroGeo news languages
 * Description: Казахский и английский варианты новости. Основные поля записи — русский.
 *
 * Ставится в wp-content/mu-plugins/ на cms.hydrogeo.kz. Angular читает поля из meta
 * (см. src/app/core/telegram-news.service.ts). Пустое поле — на сайте будет русский текст.
 */

const HG_LANGS = array( 'kz' => 'На казахском', 'en' => 'На английском' );

add_action( 'init', function () {
	foreach ( array_keys( HG_LANGS ) as $lang ) {
		register_post_meta( 'post', "hg_title_$lang", array(
			'type' => 'string', 'single' => true, 'show_in_rest' => true,
			'sanitize_callback' => 'sanitize_text_field',
		) );
		register_post_meta( 'post', "hg_text_$lang", array(
			'type' => 'string', 'single' => true, 'show_in_rest' => true,
			'sanitize_callback' => 'wp_kses_post',
		) );
	}
} );

add_action( 'add_meta_boxes', function () {
	foreach ( HG_LANGS as $lang => $label ) {
		add_meta_box( "hg_lang_$lang", $label, function ( $post ) use ( $lang ) {
			wp_nonce_field( 'hg_lang_save', "hg_lang_nonce_$lang" );
			printf(
				'<p><label><strong>Заголовок</strong><br><input type="text" name="hg_title_%1$s" value="%2$s" style="width:100%%"></label></p>',
				esc_attr( $lang ),
				esc_attr( get_post_meta( $post->ID, "hg_title_$lang", true ) )
			);
			// Тот же визуальный редактор, что и у обычной записи: фото, ссылки, форматирование.
			wp_editor( get_post_meta( $post->ID, "hg_text_$lang", true ), "hg_text_$lang", array( 'textarea_rows' => 12 ) );
		}, 'post', 'normal', 'high' );
	}
} );

add_action( 'save_post_post', function ( $post_id ) {
	if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}
	foreach ( array_keys( HG_LANGS ) as $lang ) {
		if ( ! isset( $_POST[ "hg_lang_nonce_$lang" ], $_POST[ "hg_title_$lang" ], $_POST[ "hg_text_$lang" ] )
			|| ! wp_verify_nonce( $_POST[ "hg_lang_nonce_$lang" ], 'hg_lang_save' ) ) {
			continue;
		}
		update_post_meta( $post_id, "hg_title_$lang", wp_slash( sanitize_text_field( wp_unslash( $_POST[ "hg_title_$lang" ] ) ) ) );
		update_post_meta( $post_id, "hg_text_$lang", wp_slash( wpautop( wp_kses_post( wp_unslash( $_POST[ "hg_text_$lang" ] ) ) ) ) );
	}
} );
