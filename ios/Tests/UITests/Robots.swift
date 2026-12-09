import ResortCore
import XCTest

/// Page objects for the UI journeys (plan §10.2): tests read like journeys, selectors live here.
@MainActor
struct AppRobot {
    let app: XCUIApplication

    static func launch(_ extra: [String] = []) -> AppRobot {
        let app = XCUIApplication()
        app.launchArguments = ["-uiTesting", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"] + extra
        app.launch()
        return AppRobot(app: app)
    }

    var list: XCUIElement { app.descendants(matching: .any)[AccessibilityID.resortList].firstMatch }

    func firstRow(timeout: TimeInterval = 15) -> XCUIElement {
        let row = app.descendants(matching: .any).matching(NSPredicate(format: "identifier BEGINSWITH %@", AccessibilityID.resortRowPrefix)).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: timeout), "no resort row appeared")
        return row
    }

    func openFirstResort() -> XCUIElement {
        firstRow().tap()
        let detail = app.descendants(matching: .any)[AccessibilityID.detailRoot].firstMatch
        XCTAssertTrue(detail.waitForExistence(timeout: 10), "detail did not open")
        return detail
    }

    func screenshot(_ name: String, in test: XCTestCase) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        test.add(attachment)
    }
}
