<?php
declare(strict_types=1);
// Legacy account handler disabled: it accepted client-asserted identities.
// Reopen only after server-side provider-token verification is configured.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
http_response_code(503);
echo json_encode(['status'=>'error','message'=>'El acceso a cuentas está temporalmente deshabilitado.']);
exit;
