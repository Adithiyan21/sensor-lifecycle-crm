public with sharing class AccountAssetController {

    // Main response returned to the LWC
    public class AssetSummary {

        @AuraEnabled public Integer totalAssets { get; set; }
        @AuraEnabled public Integer activeAssets { get; set; }
        @AuraEnabled public Integer closedAssets { get; set; }
        @AuraEnabled public Integer expiredAssets { get; set; }

        @AuraEnabled public List<AssetDetails> assets { get; set; }

        public AssetSummary() {
            totalAssets = 0;
            activeAssets = 0;
            closedAssets = 0;
            expiredAssets = 0;
            assets = new List<AssetDetails>();
        }
    }

    // Individual Asset information
    public class AssetDetails {

        @AuraEnabled public Id recordId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String serialNumber { get; set; }
        @AuraEnabled public String productName { get; set; }
        @AuraEnabled public String productCode { get; set; }
        @AuraEnabled public String status { get; set; }
        @AuraEnabled public String statusReason { get; set; }

        @AuraEnabled public Datetime lifecycleStartDate { get; set; }
        @AuraEnabled public Datetime lifecycleEndDate { get; set; }

        
        @AuraEnabled public String closedReason { get; set; }

        @AuraEnabled public Decimal daysToExpiry { get; set; }
        

        @AuraEnabled public Date purchaseDate { get; set; }
        @AuraEnabled public Date installDate { get; set; }

        @AuraEnabled public String description { get; set; }
    }

    @AuraEnabled(cacheable=true)
    public static AssetSummary getAssetSummary(Id accountId) {

        AssetSummary result = new AssetSummary();

        if (accountId == null) {
            return result;
        }

        try {

            List<Asset> assetRecords = [
                SELECT Id,
                       Name,
                       AccountId,
                       SerialNumber,
                       Product2.Name,
                       ProductCode,
                       Status,
                       StatusReason,
                       LifecycleStartDate,
                       LifecycleEndDate,
                       
                       Closed_Reason__c,
                       Days_to_Expiry__c,
                       
                       PurchaseDate,
                       InstallDate,
                       Description
                FROM Asset
                WHERE AccountId = :accountId
                WITH USER_MODE
                ORDER BY CreatedDate DESC
                LIMIT 2000
            ];

            result.totalAssets = assetRecords.size();

            for (Asset a : assetRecords) {

                AssetDetails item = new AssetDetails();

                item.recordId = a.Id;
                item.name = a.Name;
                item.serialNumber = a.SerialNumber;

                item.productName =
                    a.Product2 != null ? a.Product2.Name : null;

                item.productCode = a.ProductCode;
                item.status = a.Status;
                item.statusReason = a.StatusReason;

                item.lifecycleStartDate = a.LifecycleStartDate;
                item.lifecycleEndDate = a.LifecycleEndDate;

                
                item.closedReason = a.Closed_Reason__c;

                item.daysToExpiry = a.Days_to_Expiry__c;
                

                item.purchaseDate = a.PurchaseDate;
                item.installDate = a.InstallDate;
                item.description = a.Description;

                result.assets.add(item);

                // Active = Installed or Expiring; Closed = Renewed or Cancelled.
                // In Dealer Stock and Pending Installation count only in Total.
                if (a.Status == 'Installed' || a.Status == 'Expiring') {
                    result.activeAssets++;
                } else if (a.Status == 'Renewed' || a.Status == 'Cancelled') {
                    result.closedAssets++;
                }

                // Count expired Assets
                if (a.Days_to_Expiry__c != null &&
                    a.Days_to_Expiry__c <= 0) {

                    result.expiredAssets++;
                }
            }

            return result;

        } catch (Exception e) {

            throw new AuraHandledException(
                'Unable to retrieve Asset details: ' + e.getMessage()
            );
        }
    }
}