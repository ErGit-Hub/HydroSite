<?php
/**
 * Plugin Name: HydroGeo JPG only
 * Description: Картинки можно загружать только в JPG. Документы (PDF и др.) не затрагивает.
 *
 * Ставится в wp-content/mu-plugins/ на cms.hydrogeo.kz.
 */

add_filter( 'wp_handle_upload_prefilter', function ( $file ) {
	// Тип определяем по имени файла: заголовку от браузера доверять нельзя.
	$type = wp_check_filetype( $file['name'], wp_get_mime_types() )['type'];
	if ( $type && 0 === strpos( $type, 'image/' ) && 'image/jpeg' !== $type ) {
		$file['error'] = 'Картинки принимаются только в формате JPG (.jpg). Сохраните фото как JPG и загрузите снова.';
	}
	return $file;
} );
