#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_edfi_routes(httplib::Server& svr, AuthMiddleware& mw) {
    // Ed-Fi v6 + OneRoster 1.2 export endpoints

    svr.Get("/api/v1/edfi/students", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"studentUniqueId","STU-2026-0101"},{"firstName","Alice"},{"lastSurname","Johnson"},{"birthDate","2010-05-15"},{"sexDescriptor","uri://ed-fi.org/SexDescriptor#Female"},{"hispanicLatinoEthnicity",false},{"races",json::array({{"raceDescriptor","uri://ed-fi.org/RaceDescriptor#White"}})},{"addresses",json::array({{"addressTypeDescriptor","uri://ed-fi.org/AddressTypeDescriptor#Home"},{"streetNumberName","123 Oak Street"},{"city","Springfield"},{"stateAbbreviationDescriptor","uri://ed-fi.org/StateAbbreviationDescriptor#IL"},{"postalCode","62701"}})}},
            {{"studentUniqueId","STU-2026-0102"},{"firstName","Bob"},{"lastSurname","Miller"},{"birthDate","2011-03-22"},{"sexDescriptor","uri://ed-fi.org/SexDescriptor#Male"},{"hispanicLatinoEthnicity",false},{"races",json::array({{"raceDescriptor","uri://ed-fi.org/RaceDescriptor#Asian"}})},{"addresses",json::array({{"addressTypeDescriptor","uri://ed-fi.org/AddressTypeDescriptor#Home"},{"streetNumberName","456 Elm Ave"},{"city","Springfield"},{"stateAbbreviationDescriptor","uri://ed-fi.org/StateAbbreviationDescriptor#IL"},{"postalCode","62702"}})}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/edfi/staff", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"staffUniqueId","STF-001"},{"firstName","John"},{"lastSurname","Smith"},{"staffClassificationDescriptor","uri://ed-fi.org/StaffClassificationDescriptor#Teacher"},{"highestCompletedLevelOfEducation","uri://ed-fi.org/LevelOfEducationDescriptor#Master's"},{"yearsOfTeachingExperience",12},{"credentials",json::array({{"credentialFieldDescriptor","Mathematics"},{"credentialTypeDescriptor","Certification"},{"issuanceDate","2020-06-01"},{"expirationDate","2026-06-01"}})}},
            {{"staffUniqueId","STF-002"},{"firstName","Sarah"},{"lastSurname","Connor"},{"staffClassificationDescriptor","uri://ed-fi.org/StaffClassificationDescriptor#Teacher"},{"highestCompletedLevelOfEducation","uri://ed-fi.org/LevelOfEducationDescriptor#Bachelor's"},{"yearsOfTeachingExperience",8},{"credentials",json::array({{"credentialFieldDescriptor","Physics"},{"credentialTypeDescriptor","Certification"},{"issuanceDate","2021-01-15"},{"expirationDate","2027-01-15"}})}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/edfi/enrollment", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"studentReference",{{"studentUniqueId","STU-2026-0101"}}},{"schoolReference",{{"schoolId","SCHOOL-001"}}},{"entryDate","2025-08-15"},{"entryGradeLevelDescriptor","uri://ed-fi.org/GradeLevelDescriptor#Tenth grade"},{"entryTypeDescriptor","uri://ed-fi.org/EntryTypeDescriptor#Original"},{"exitWithdrawDate",nullptr}},
            {{"studentReference",{{"studentUniqueId","STU-2026-0102"}}},{"schoolReference",{{"schoolId","SCHOOL-001"}}},{"entryDate","2025-08-15"},{"entryGradeLevelDescriptor","uri://ed-fi.org/GradeLevelDescriptor#Ninth grade"},{"entryTypeDescriptor","uri://ed-fi.org/EntryTypeDescriptor#Transfer"},{"exitWithdrawDate",nullptr}}
        }).dump(), "application/json");
    });

    // OneRoster 1.2 Classes export
    svr.Get("/api/v1/edfi/oneroster/classes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"classes", json::array({
            {{"sourcedId","class-001"},{"status","active"},{"title","Advanced Calculus"},{"classCode","MATH-401"},{"classType","scheduled"},{"course",{{"sourcedId","course-math-401"}}},{"school",{{"sourcedId","school-001"}}},{"terms",json::array({{"sourcedId","term-2025-fall"}})},{"periods",json::array({"Period 1","Period 2"})}},
            {{"sourcedId","class-002"},{"status","active"},{"title","AP Physics"},{"classCode","PHYS-301"},{"classType","scheduled"},{"course",{{"sourcedId","course-phys-301"}}},{"school",{{"sourcedId","school-001"}}},{"terms",json::array({{"sourcedId","term-2025-fall"}})},{"periods",json::array({"Period 3"})}}
        })}}.dump(), "application/json");
    });

    // OneRoster enrollments
    svr.Get("/api/v1/edfi/oneroster/enrollments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"enrollments", json::array({
            {{"sourcedId","enr-001"},{"status","active"},{"role","student"},{"user",{{"sourcedId","STU-2026-0101"}}},{"class",{{"sourcedId","class-001"}}}},
            {{"sourcedId","enr-002"},{"status","active"},{"role","teacher"},{"user",{{"sourcedId","STF-001"}}},{"class",{{"sourcedId","class-001"}}}}
        })}}.dump(), "application/json");
    });
}

} // namespace sis
