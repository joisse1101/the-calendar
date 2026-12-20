# Spec Delta

## ADDED Requirements

### Requirement: The camera feed is optional and read-only
The Pi setup SHALL mount the folder named by `CAMERA_FEED_DIR` in `.env` into the calendar container read-only, and SHALL leave the camera feed off when that setting is empty. The documentation SHALL explain how to give the calendar's service account read-only access to the camera's shared folder.

#### Scenario: Feed not set
- **WHEN** `CAMERA_FEED_DIR` is empty
- **THEN** the calendar starts as before and shows no camera switch

#### Scenario: Feed set
- **WHEN** `CAMERA_FEED_DIR` names the shared folder
- **THEN** the container sees it read-only, and a write into it from inside the container fails

#### Scenario: Service account cannot write
- **WHEN** the access guide has been followed
- **THEN** the `calendar` account can read the feed and cannot create a file in it, while the camera's own account still can
