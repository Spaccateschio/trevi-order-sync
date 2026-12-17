# Companies
- Closed network: new links only via invite; company search/requests require companies.is_discoverable (super admin only).

- Associa aziende: group colour is presentation; requests and per-record responses use request_customer_link / decide_customer_link, and unlink_customer_link cancels pending requests without removing existing access. Dashboard inbox uses verified recipient email or existing-company administrator checks in SQL; granting another administrator requires the current owner and reuses collaborator RPCs. Operational pages never read simulated responses.
