# Spec Delta

## REMOVED Requirements

### Requirement: Editing as name picker
**Reason**: A device has one fixed name, set by an admin.
**Migration**: The calendar shows the name as a fixed indicator (`name-management`).

### Requirement: Name is remembered in the browser
**Reason**: The server knows the name from the registered device.
**Migration**: The browser keeps a device identity instead (`device-access`). The stored name is ignored.

### Requirement: Name is sent with every write
**Reason**: A name sent by the client cannot be trusted.
**Migration**: The server takes the name from the device. An `editor` field is ignored.

### Requirement: Name validation
**Reason**: Writes no longer carry a name.
**Migration**: Names are validated when an admin adds them (`name-management`).

### Requirement: Name never limits access
**Reason**: The name now decides whether a device can reach the calendar and the admin page.
**Migration**: See `device-access` and `name-management`.
