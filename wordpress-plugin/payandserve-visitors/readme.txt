=== Pay&Serve Visitor Management ===
Contributors: payandserve
Tags: visitor management, reception, kiosk, check-in, visitor log
Requires at least: 5.8
Tested up to: 6.8
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A premium visitor check-in kiosk and reception dashboard for Pay&Serve offices. Runs on any WordPress hosting, including shared hosting.

== Description ==

**Visitor kiosk** (shortcode `[payandserve_visitors]`)

* 8 visitor categories: Job Applicant / Interview, LDP Customer, Interviewer / HR, Business Partner, General Visitor, Job Seeker, Employee Guest, Other.
* Step-by-step form with questions specific to each category (résumé upload for interviews and job seekers, loan details for LDP customers, and more).
* Live camera photo with retake, or upload a photo instead. Photos are resized on the device before upload.
* Arrival time is set by the server in Indian Standard Time (or your chosen zone). Visitors cannot change it.
* Success screen with a digital visitor pass: QR code, photo, visitor ID. Download as an image or print.
* Duplicate-submission protection, spam trap and per-device rate limit.
* Returns to the start screen automatically for the next visitor.

**Reception dashboard**

* Today's figures, who is inside now, and warnings for visitors who never checked out.
* Full visitor list with search (name, mobile, visitor ID) and filters (category, department, status, dates).
* Visitor profile with photo, all details, résumé download and full history.
* Edit details, check in / check out, delete, bulk actions.
* Export to Excel (.xlsx) or CSV, print the list, print any visitor's pass.
* Analytics: daily and monthly trends, categories, departments, interviews vs LDP customers, busiest hour. Every chart can be shown as a table.
* "Visitor Reception" user role for front-desk staff.

**Customisation**

* Logo, company name, four brand colours and fonts.
* All kiosk wording: welcome, thank-you message, pass footer, consent text.
* Turn fields and photo requirement on or off, résumé size limit, auto-reset timer, full-screen mode, clock.
* Rename, reorder or hide categories. Add, rename, reorder or remove departments.
* Email alerts to staff (optionally only for some categories).
* Automatic deletion of old records, time zone, visitor ID prefix.

**Privacy & security**

* Photos and résumés are stored in a private folder with random names and blocked from direct web access. Only signed-in staff can open them.
* Every staff action is protected by WordPress permissions and security tokens.
* Uploads are checked by their real file content, not just the file name.

== Installation ==

1. In WordPress go to Plugins → Add New → Upload Plugin, choose `payandserve-visitors.zip`, then Install Now and Activate.
2. A page called "Visitor Check-in" is created for you. Open it on the reception tablet.
3. Go to Visitors → Settings to add your branding and choose what the form asks.
4. Make sure the site uses https:// (needed for the camera).

== Frequently Asked Questions ==

= The camera doesn't start =
Browsers only allow the camera on secure (https://) pages. Turn on SSL in your hosting panel. Visitors can always upload a photo instead.

= Can staff use it without being full administrators? =
Yes. Create users with the "Visitor Reception" role.

= Is data deleted when I deactivate the plugin? =
No. Data is only deleted if you turn on "Delete all visitor data when the plugin is deleted" and then delete the plugin.

== Third-party libraries ==

* QR Code Generator 1.4.4 by Kazuhiko Arase — MIT licence.
* Chart.js 4.4.7 — MIT licence.
* Lucide icons — ISC licence.

== Changelog ==

= 1.0.0 =
* First release.
