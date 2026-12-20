# raspberry-pi-deployment Specification

## Purpose
Defines how a released calendar is published, installed on a 64-bit Raspberry Pi, reached from home and away, updated and kept.

## Requirements

### Requirement: A release publishes an installable calendar
Publishing a GitHub Release SHALL publish a Linux ARM 64-bit image tagged with the release tag, and attach to the release a bundle of the files the Pi needs.

#### Scenario: Release published
- **WHEN** a release with tag `v1.0.0` is published
- **THEN** an image tagged `v1.0.0` can be pulled and the release holds the bundle

#### Scenario: Pre-release
- **WHEN** the published release is marked as a pre-release
- **THEN** its tagged image is published and the image a default install pulls does not change

### Requirement: Nothing broken is published
The system SHALL publish only after the build, the tests and a start-up check of the ARM image have passed, and SHALL run the same checks on pull requests without publishing.

#### Scenario: Failing test
- **WHEN** a test fails during a release
- **THEN** no image and no bundle are published

#### Scenario: Pull request
- **WHEN** a pull request is opened
- **THEN** the image is built and checked, and nothing is published

### Requirement: Reached by name at home
The installed calendar SHALL be reachable on the home network at `http://calendar.local`, and the OMV admin page at `http://omv.local`, with no port in the address and no router or modem change.

#### Scenario: Calendar by name
- **WHEN** a home device without Tailscale opens `http://calendar.local`
- **THEN** the calendar page is shown

#### Scenario: OMV by name
- **WHEN** the same device opens `http://omv.local`
- **THEN** the OMV login page is shown

### Requirement: Reached by name through Tailscale
A device with Tailscale on SHALL reach the calendar at `http://calendar.home.arpa` and the OMV admin page at `http://omv.home.arpa`, at home or away.

#### Scenario: Calendar away from home
- **WHEN** a device with Tailscale on, outside the home network, opens `http://calendar.home.arpa`
- **THEN** the calendar page is shown

#### Scenario: OMV away from home
- **WHEN** the same device opens `http://omv.home.arpa`
- **THEN** the OMV login page is shown

### Requirement: Only the four names are answered
On port 80 the Pi SHALL answer only `calendar.local`, `calendar.home.arpa`, `omv.local` and `omv.home.arpa`, and SHALL close any other request without a response.

#### Scenario: Another name or a bare address
- **WHEN** a device asks port 80 using the Pi's own name, its Tailscale name or its address
- **THEN** the connection is closed with no page

### Requirement: Request limit stays per device
Behind the proxy, the request limit SHALL still count each device apart, and a device SHALL NOT be able to choose the address it is counted under.

#### Scenario: Two devices
- **WHEN** one device is refused for making too many requests
- **THEN** another device is still served

#### Scenario: Forged address header
- **WHEN** a device sends its own `X-Forwarded-For` header
- **THEN** it is still counted under its real address

### Requirement: Data survives updates
Events and the change log SHALL be kept in a folder on the Pi that replacing or removing the containers does not delete.

#### Scenario: Update
- **WHEN** the owner updates to a newer release
- **THEN** the events and change log from before the update are still there

### Requirement: Runs again after a restart
The calendar, the proxy and all four names SHALL come back without any action after the Pi restarts.

#### Scenario: Reboot
- **WHEN** the Pi is restarted
- **THEN** `http://calendar.local` works again

### Requirement: The owner chooses the version
The installed calendar SHALL change version only when the owner runs an update, and the owner SHALL be able to run an earlier release.

#### Scenario: New release, no action
- **WHEN** a new release is published and the owner does nothing
- **THEN** the Pi keeps running the version it had

#### Scenario: Going back
- **WHEN** the owner sets an earlier release tag and updates
- **THEN** that release runs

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
