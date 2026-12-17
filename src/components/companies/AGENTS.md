# Companies
- Closed network: new links only via invite; company search/requests require companies.is_discoverable (super admin only).

- Associa aziende: group colour is presentation; requests and per-record responses use request_customer_link / decide_customer_link, and unlink_customer_link cancels pending requests without removing existing access. Dashboard inbox uses verified recipient email or existing-company administrator checks in SQL; the supplier-chosen verified recipient becomes administrator on their own confirmation (owner-attributed collaborator invitation created and accepted inside decide_customer_link, no owner approval); only an existing non-admin member still needs the owner. Operational pages never read simulated responses.
