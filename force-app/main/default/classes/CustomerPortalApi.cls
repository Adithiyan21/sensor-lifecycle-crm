/**
 * Public REST endpoints for passwordless customer login, called by the website through the site URL:
 *   POST /services/apexrest/customer-portal/code/request  {name, email, phone}
 *   POST /services/apexrest/customer-portal/code/send     {requestKey}  (code is sent by email)
 *   POST /services/apexrest/customer-portal/code/verify   {requestKey, code}
 *   POST /services/apexrest/customer-portal/me            {token}
 *   POST /services/apexrest/customer-portal/logout        {token}
 *   GET  /services/apexrest/customer-portal/me            header X-Portal-Token (legacy)
 * The token travels in the body because the Experience site's /sf/api proxy drops custom request
 * headers such as X-Portal-Token; the header is still read as a fallback.
 * Messages are deliberately generic and never say which detail was wrong.
 */
@RestResource(urlMapping='/customer-portal/*')
global with sharing class CustomerPortalApi {

    @TestVisible static final String TOKEN_HEADER = 'X-Portal-Token';
    static final String MSG_NOT_VERIFIED = 'We could not verify those details. Please check them and try again.';
    static final Map<String, String> MESSAGES = new Map<String, String>{
        CustomerPortalService.NOT_FOUND => MSG_NOT_VERIFIED,
        CustomerPortalService.INVALID => 'This login request has expired. Please start again.',
        CustomerPortalService.INVALID_CODE => 'That code is not valid or has expired. Please try again or request a new code.',
        CustomerPortalService.RATE_LIMITED => 'Too many code requests — try again in 15 minutes.',
        CustomerPortalService.EMAIL_FAILED => 'We could not send the email right now. Please try again shortly.'
    };

    @HttpPost
    global static void post() {
        RestRequest req = RestContext.request;
        RestResponse res = RestContext.response;
        try {
            Map<String, Object> body = parse(req.requestBody);
            Map<String, Object> out;
            switch on route(req.requestURI) {
                when 'code/request' {
                    out = CustomerPortalService.requestCode(str(body, 'name'), str(body, 'email'), str(body, 'phone'));
                }
                when 'code/send' {
                    out = CustomerPortalService.sendCode(str(body, 'requestKey'));
                }
                when 'code/verify' {
                    out = CustomerPortalService.verifyCode(str(body, 'requestKey'), str(body, 'code'));
                }
                when 'me' {
                    replyDashboard(res, tokenOf(req, body));
                    return;
                }
                when 'logout' {
                    out = CustomerPortalService.logout(tokenOf(req, body));
                }
                when else {
                    reply(res, 404, error('NOT_SUPPORTED', 'Not found.'));
                    return;
                }
            }
            String status = (String) out.get('status');
            if (MESSAGES.containsKey(status)) {
                out.put('message', MESSAGES.get(status));
            }
            if (status == CustomerPortalService.RATE_LIMITED && out.get('retryMinutes') != null) {
                Integer mins = (Integer) out.get('retryMinutes');
                out.put('message', 'Too many code requests — try again in ' + mins + (mins == 1 ? ' minute.' : ' minutes.'));
            }
            reply(res, 200, out);
        } catch (Exception e) {
            reply(res, 400, error('ERROR', 'Something went wrong. Please try again.'));
        }
    }

    @HttpGet
    global static void get() {
        RestRequest req = RestContext.request;
        RestResponse res = RestContext.response;
        if (route(req.requestURI) != 'me') {
            reply(res, 404, error('NOT_SUPPORTED', 'Not found.'));
            return;
        }
        replyDashboard(res, tokenOf(req, null));
    }

    static void replyDashboard(RestResponse res, String token) {
        try {
            CustomerPortalService.Dashboard d = CustomerPortalService.getDashboard(token);
            if (d == null) {
                reply(res, 401, error('UNAUTHORIZED', 'Your session has ended. Please log in again.'));
            } else {
                reply(res, 200, d);
            }
        } catch (Exception e) {
            reply(res, 400, error('ERROR', 'Something went wrong. Please try again.'));
        }
    }

    /** Token from the JSON body first, then the X-Portal-Token header (any letter case). */
    @TestVisible
    static String tokenOf(RestRequest req, Map<String, Object> body) {
        String t = body == null ? null : str(body, 'token');
        if (String.isNotBlank(t)) {
            return t;
        }
        if (req.headers != null) {
            for (String k : req.headers.keySet()) {
                if (k != null && k.equalsIgnoreCase(TOKEN_HEADER)) {
                    return req.headers.get(k);
                }
            }
        }
        return null;
    }

    @TestVisible
    static String route(String uri) {
        String r = (uri == null ? '' : uri).substringBefore('?').substringAfter('/customer-portal/');
        return r.removeEnd('/').toLowerCase();
    }

    static Map<String, Object> parse(Blob body) {
        if (body == null || body.size() == 0) {
            return new Map<String, Object>();
        }
        Object o = JSON.deserializeUntyped(body.toString());
        return o instanceof Map<String, Object> ? (Map<String, Object>) o : new Map<String, Object>();
    }

    static String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v == null ? null : String.valueOf(v);
    }

    static Map<String, Object> error(String status, String message) {
        return new Map<String, Object>{ 'status' => status, 'message' => message };
    }

    static void reply(RestResponse res, Integer code, Object body) {
        res.statusCode = code;
        res.addHeader('Content-Type', 'application/json');
        res.addHeader('Cache-Control', 'no-store');
        res.responseBody = Blob.valueOf(JSON.serialize(body, true));
    }
}