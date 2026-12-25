<?php
/** Retired insecure legacy web-deploy endpoint. Deploy only via authenticated Git/hosting. */
http_response_code(410);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
echo json_encode(['status'=>'error','error'=>'legacy_deploy_retired']);
exit;
