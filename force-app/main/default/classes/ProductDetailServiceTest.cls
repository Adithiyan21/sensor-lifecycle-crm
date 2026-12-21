@IsTest
private class ProductDetailServiceTest {

    @TestSetup
    static void setup() {
        Product2 active = new Product2(Name = 'Test Pressure Sensor', ProductCode = 'TST-PRS-1',
            Family = 'Pressure', IsActive = true, Validity_Months__c = 24);
        Product2 other = new Product2(Name = 'Test Door Sensor', ProductCode = 'TST-DOOR-1',
            Family = 'Door', IsActive = true, Validity_Months__c = 12);
        Product2 inactive = new Product2(Name = 'Old Sensor', ProductCode = 'TST-OLD-1',
            Family = 'Pressure', IsActive = false, Validity_Months__c = 6);
        insert new List<Product2>{ active, other, inactive };

        insert new PricebookEntry(Pricebook2Id = Test.getStandardPricebookId(),
            Product2Id = active.Id, UnitPrice = 1500, IsActive = true);
    }

    static Map<String, Object> call(String path, Map<String, String> params) {
        RestRequest req = new RestRequest();
        req.requestURI = '/services/apexrest' + path;
        req.httpMethod = 'GET';
        if (params != null) {
            req.params.putAll(params);
        }
        RestContext.request = req;
        RestContext.response = new RestResponse();

        Test.startTest();
        ProductDetailService.getProduct();
        Test.stopTest();

        Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(
            RestContext.response.responseBody.toString());
        body.put('_status', RestContext.response.statusCode);
        return body;
    }

    @IsTest
    static void listsActiveProductsWithCustomFields() {
        Map<String, Object> body = call('/getproduct/', null);

        Assert.areEqual(200, body.get('_status'));
        Assert.areEqual(2, body.get('count'), 'inactive product must be excluded');

        Map<String, Object> pressure;
        for (Object o : (List<Object>) body.get('products')) {
            Map<String, Object> p = (Map<String, Object>) o;
            if (p.get('productCode') == 'TST-PRS-1') {
                pressure = p;
            }
        }
        Assert.isNotNull(pressure);
        Assert.areEqual(1500, (Decimal) pressure.get('standardPrice'));

        Boolean foundValidity = false;
        for (Object o : (List<Object>) pressure.get('customFields')) {
            Map<String, Object> f = (Map<String, Object>) o;
            if (f.get('apiName') == 'Validity_Months__c') {
                foundValidity = true;
                Assert.areEqual(24, (Decimal) f.get('value'));
                Assert.areEqual('double', f.get('type'));
                Assert.isNotNull(f.get('label'));
            }
        }
        Assert.isTrue(foundValidity, 'Validity_Months__c must be returned as a custom field');
    }

    @IsTest
    static void filtersByFamily() {
        Map<String, Object> body = call('/getproduct/', new Map<String, String>{ 'family' => 'Door' });
        Assert.areEqual(1, body.get('count'));
    }

    @IsTest
    static void getsOneByProductCode() {
        Map<String, Object> body = call('/getproduct/TST-OLD-1', null);
        Assert.areEqual(200, body.get('_status'));
        Assert.areEqual('Old Sensor', body.get('name'));
        Assert.areEqual(false, body.get('isActive'));
    }

    @IsTest
    static void getsOneById() {
        Product2 p = [SELECT Id FROM Product2 WHERE ProductCode = 'TST-DOOR-1'];
        Map<String, Object> body = call('/getproduct/' + p.Id, null);
        Assert.areEqual(200, body.get('_status'));
        Assert.areEqual('Test Door Sensor', body.get('name'));
        Assert.isNull(body.get('standardPrice'));
    }

    @IsTest
    static void returns404WhenMissing() {
        Map<String, Object> body = call('/getproduct/NO-SUCH-CODE', null);
        Assert.areEqual(404, body.get('_status'));
        Assert.areEqual('NOT_FOUND', body.get('errorCode'));
    }

    @IsTest
    static void parsesPath() {
        Assert.isNull(ProductDetailService.lastPathSegment('/services/apexrest/getproduct'));
        Assert.isNull(ProductDetailService.lastPathSegment('/services/apexrest/getproduct/'));
        Assert.areEqual('A B', ProductDetailService.lastPathSegment('/services/apexrest/getproduct/A%20B?x=1'));
    }
}
