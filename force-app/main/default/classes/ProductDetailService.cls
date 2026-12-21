/**
 * REST endpoint for product details, including every custom field on Product2.
 *
 *   GET /services/apexrest/getproduct/                 -> all active products
 *   GET /services/apexrest/getproduct/?family=Pressure -> active products in one family
 *   GET /services/apexrest/getproduct/{Id|ProductCode} -> one product (active or not)
 *
 * Custom fields are discovered at runtime from the Product2 describe, so a field added later
 * appears in the response without a code change. Each one is returned with its label, type and value.
 * Queries run in USER_MODE: the caller's object, field and sharing access is enforced.
 */
@RestResource(urlMapping='/getproduct/*')
global with sharing class ProductDetailService {

    @TestVisible static final Integer MAX_ROWS = 200;
    static final Boolean MULTI_CURRENCY = UserInfo.isMultiCurrencyOrganization();
    static final List<String> STANDARD_FIELDS = new List<String>{
        'Id', 'Name', 'ProductCode', 'Family', 'Description', 'IsActive', 'QuantityUnitOfMeasure'
    };

    @HttpGet
    global static void getProduct() {
        RestRequest req = RestContext.request;
        RestResponse res = RestContext.response;
        res.addHeader('Content-Type', 'application/json');

        try {
            String key = lastPathSegment(req.requestURI);
            Object body;
            if (String.isNotBlank(key)) {
                List<ProductDto> found = query(key, null);
                if (found.isEmpty()) {
                    respond(res, 404, new ErrorBody('NOT_FOUND', 'No product with Id or ProductCode "' + key + '".'));
                    return;
                }
                body = found[0];
            } else {
                List<ProductDto> products = query(null, req.params.get('family'));
                body = new ListBody(products);
            }
            respond(res, 200, body);
        } catch (System.QueryException e) {
            respond(res, 403, new ErrorBody('ACCESS_DENIED', e.getMessage()));
        } catch (Exception e) {
            respond(res, 500, new ErrorBody('SERVER_ERROR', e.getMessage()));
        }
    }

    // ------------------------------------------------------------------ query

    @TestVisible
    static List<ProductDto> query(String key, String family) {
        List<Schema.DescribeFieldResult> customFields = customFields();

        List<String> fields = new List<String>(STANDARD_FIELDS);
        for (Schema.DescribeFieldResult f : customFields) {
            fields.add(f.getName());
        }

        Map<String, Object> binds = new Map<String, Object>{
            'maxRows' => MAX_ROWS,
            'stdPricebookId' => standardPricebookId()
        };
        List<String> filters = new List<String>();
        if (String.isNotBlank(key)) {
            binds.put('key', key);
            filters.add(looksLikeProductId(key) ? 'Id = :key' : 'ProductCode = :key');
        } else {
            filters.add('IsActive = true');
            if (String.isNotBlank(family)) {
                binds.put('family', family);
                filters.add('Family = :family');
            }
        }

        String soql = 'SELECT ' + String.join(fields, ', ')
            + ', (SELECT UnitPrice' + (MULTI_CURRENCY ? ', CurrencyIsoCode' : '') + ' FROM PricebookEntries WHERE Pricebook2Id = :stdPricebookId AND IsActive = true LIMIT 1)'
            + ' FROM Product2 WHERE ' + String.join(filters, ' AND ')
            + ' ORDER BY Family, Name LIMIT :maxRows';

        List<ProductDto> result = new List<ProductDto>();
        for (Product2 p : (List<Product2>) Database.queryWithBinds(soql, binds, AccessLevel.USER_MODE)) {
            result.add(new ProductDto(p, customFields));
        }
        return result;
    }

    static Id standardPricebookId() {
        if (Test.isRunningTest()) {
            return Test.getStandardPricebookId();
        }
        List<Pricebook2> std = [SELECT Id FROM Pricebook2 WHERE IsStandard = true LIMIT 1];
        return std.isEmpty() ? null : std[0].Id;
    }

    /** Custom Product2 fields the running user can read, in label order. */
    @TestVisible
    static List<Schema.DescribeFieldResult> customFields() {
        Map<String, Schema.DescribeFieldResult> byLabel = new Map<String, Schema.DescribeFieldResult>();
        for (Schema.SObjectField token : Schema.SObjectType.Product2.fields.getMap().values()) {
            Schema.DescribeFieldResult d = token.getDescribe();
            if (d.isCustom() && d.isAccessible()) {
                byLabel.put(d.getLabel() + '|' + d.getName(), d);
            }
        }
        List<String> keys = new List<String>(byLabel.keySet());
        keys.sort();
        List<Schema.DescribeFieldResult> ordered = new List<Schema.DescribeFieldResult>();
        for (String k : keys) {
            ordered.add(byLabel.get(k));
        }
        return ordered;
    }

    // ------------------------------------------------------------------ helpers

    @TestVisible
    static String lastPathSegment(String uri) {
        if (String.isBlank(uri)) {
            return null;
        }
        String path = uri.substringBefore('?').removeEnd('/');
        String last = EncodingUtil.urlDecode(path.substringAfterLast('/'), 'UTF-8');
        return last.equalsIgnoreCase('getproduct') ? null : last;
    }

    static Boolean looksLikeProductId(String key) {
        if (!(key.length() == 15 || key.length() == 18) || !key.startsWith('01t')) {
            return false;
        }
        try {
            Id.valueOf(key);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    static void respond(RestResponse res, Integer status, Object body) {
        res.statusCode = status;
        res.responseBody = Blob.valueOf(JSON.serialize(body, false));
    }

    // ------------------------------------------------------------------ response shapes

    global class ListBody {
        public Integer count;
        public List<ProductDto> products;
        ListBody(List<ProductDto> products) {
            this.count = products.size();
            this.products = products;
        }
    }

    global class ProductDto {
        public Id id;
        public String name;
        public String productCode;
        public String family;
        public String description;
        public Boolean isActive;
        public String quantityUnitOfMeasure;
        public Decimal standardPrice;
        public String currencyIsoCode;
        public List<CustomFieldDto> customFields = new List<CustomFieldDto>();

        ProductDto(Product2 p, List<Schema.DescribeFieldResult> fields) {
            id = p.Id;
            name = p.Name;
            productCode = p.ProductCode;
            family = p.Family;
            description = p.Description;
            isActive = p.IsActive;
            quantityUnitOfMeasure = p.QuantityUnitOfMeasure;
            if (!p.PricebookEntries.isEmpty()) {
                PricebookEntry pbe = p.PricebookEntries[0];
                standardPrice = pbe.UnitPrice;
                currencyIsoCode = MULTI_CURRENCY ? (String) pbe.get('CurrencyIsoCode') : UserInfo.getDefaultCurrency();
            }
            for (Schema.DescribeFieldResult f : fields) {
                customFields.add(new CustomFieldDto(f, p.get(f.getName())));
            }
        }
    }

    global class CustomFieldDto {
        public String apiName;
        public String label;
        public String type;
        public Object value;
        public String helpText;

        CustomFieldDto(Schema.DescribeFieldResult f, Object value) {
            apiName = f.getName();
            label = f.getLabel();
            type = String.valueOf(f.getType()).toLowerCase();
            helpText = f.getInlineHelpText();
            this.value = value;
        }
    }

    global class ErrorBody {
        public String errorCode;
        public String message;
        ErrorBody(String errorCode, String message) {
            this.errorCode = errorCode;
            this.message = message;
        }
    }
}
