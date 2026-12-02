Pod::Spec.new do |s|
  s.name           = 'MementoRecordingFiles'
  s.version        = '0.1.0'
  s.summary        = 'Joins and checks Memento recording segments'
  s.description    = 'Joins the finished AAC segments of a story recording into one m4a without re-encoding, and reports whether a segment is readable.'
  s.license        = 'UNLICENSED'
  s.author         = 'Memento'
  s.homepage       = 'https://mymemento.io'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
